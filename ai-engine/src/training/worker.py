import gc
import inspect
import math
import time
import threading
from typing import Dict, Any, Optional, List

from pydantic import BaseModel, Field

from ..config import config
from ..registry.deployment_map import resolve_deployment_target
from ..registry.manifest import generate_manifest_for_directory
from .dataset_curator import validate_and_curate_dataset
from .checkpoints import save_lora_checkpoint


class TrainingJobStatus(BaseModel):
    job_id: str
    organization_id: str
    base_model_alias: str
    status: str
    progress_percent: float = 0.0
    current_epoch: int = 0
    total_epochs: int = 3
    loss_history: List[Dict[str, Any]] = Field(default_factory=list)
    final_loss: Optional[float] = None
    eval_metrics: Optional[Dict[str, Any]] = None
    checkpoint_path: Optional[str] = None
    checkpoint_manifest: Optional[Dict[str, Any]] = None
    error: Optional[str] = None
    started_at: float = Field(default_factory=time.time)
    completed_at: Optional[float] = None


class TrainingWorker:
    """Runs genuine PEFT/QLoRA training in a background worker thread."""

    def __init__(self):
        self.active_jobs: Dict[str, TrainingJobStatus] = {}
        self.cancelled_job_ids: set[str] = set()

    def get_job_status(self, job_id: str) -> Optional[TrainingJobStatus]:
        return self.active_jobs.get(job_id)

    def cancel_job(self, job_id: str) -> bool:
        job = self.active_jobs.get(job_id)
        if not job or job.status in {"completed", "failed", "cancelled"}:
            return False
        self.cancelled_job_ids.add(job_id)
        job.status, job.completed_at = "cancelled", time.time()
        return True

    def start_training_job(self, job_id, organization_id, base_model_alias, dataset_records, hyperparameters):
        if job_id in self.active_jobs:
            raise ValueError(f"Training job '{job_id}' already exists.")
        job = TrainingJobStatus(job_id=job_id, organization_id=organization_id,
                                base_model_alias=base_model_alias, status="queued",
                                total_epochs=int(hyperparameters.get("epochs", 3)))
        self.active_jobs[job_id] = job
        threading.Thread(target=self._execute_training_loop_sync,
                         args=(job_id, organization_id, base_model_alias, dataset_records, hyperparameters),
                         daemon=True).start()
        return job

    def _execute_training_loop_sync(self, job_id, organization_id, base_model_alias, dataset_records, hyperparameters):
        job = self.active_jobs[job_id]
        model = trainer = None
        try:
            job.status, job.progress_percent = "preparing", 5.0
            train_records, eval_records, _ = validate_and_curate_dataset(dataset_records, organization_id)
            if job_id in self.cancelled_job_ids:
                return

            import torch
            from datasets import Dataset
            from transformers import (AutoModelForCausalLM, AutoTokenizer, BitsAndBytesConfig,
                                      DataCollatorForSeq2Seq, Trainer, TrainerCallback, TrainingArguments)
            from peft import LoraConfig, TaskType, get_peft_model, prepare_model_for_kbit_training

            target = resolve_deployment_target(base_model_alias, organization_id)
            model_id, local_dir = target.deployment.default_base_model_id, target.base_model_dir
            local_available = local_dir.exists() and any(local_dir.iterdir())
            if not local_available and not config.allow_model_download:
                raise RuntimeError(f"Base model '{model_id}' is not cached and downloads are disabled.")
            source = str(local_dir) if local_available else model_id

            job.progress_percent = 12.0
            tokenizer = AutoTokenizer.from_pretrained(source, cache_dir=str(config.hf_cache_dir), local_files_only=local_available)
            if tokenizer.pad_token is None:
                tokenizer.pad_token = tokenizer.eos_token

            use_cuda = torch.cuda.is_available()
            load_kwargs = {"cache_dir": str(config.hf_cache_dir), "local_files_only": local_available}
            if use_cuda:
                load_kwargs.update({"quantization_config": BitsAndBytesConfig(load_in_4bit=True, bnb_4bit_quant_type="nf4",
                    bnb_4bit_compute_dtype=torch.float16, bnb_4bit_use_double_quant=True), "device_map": "auto"})
            else:
                load_kwargs["torch_dtype"] = torch.float32
            model = AutoModelForCausalLM.from_pretrained(source, **load_kwargs)
            model.config.use_cache = False
            if use_cuda:
                model = prepare_model_for_kbit_training(model)

            # Training is the explicit model-acquisition path; inference stays download-free.
            if not local_available:
                local_dir.mkdir(parents=True, exist_ok=True)
                model.save_pretrained(str(local_dir), safe_serialization=True)
                tokenizer.save_pretrained(str(local_dir))
                generate_manifest_for_directory(local_dir, model_id, base_model_alias, "CausalLM", "base",
                                                target.context_window, "4bit" if use_cuda else "fp32")

            lora_r = int(hyperparameters.get("loraR", hyperparameters.get("lora_r", 16)))
            lora_alpha = int(hyperparameters.get("loraAlpha", hyperparameters.get("lora_alpha", lora_r * 2)))
            lora_dropout = float(hyperparameters.get("loraDropout", hyperparameters.get("lora_dropout", 0.05)))
            model = get_peft_model(model, LoraConfig(r=lora_r, lora_alpha=lora_alpha, lora_dropout=lora_dropout,
                bias="none", task_type=TaskType.CAUSAL_LM,
                target_modules=["q_proj", "k_proj", "v_proj", "o_proj"]))

            def tokenize(record):
                messages = record["messages"]
                text = tokenizer.apply_chat_template(messages, tokenize=False, add_generation_prompt=False) \
                    if getattr(tokenizer, "chat_template", None) else "\n".join(f"{m['role']}: {m['content']}" for m in messages)
                encoded = tokenizer(text, truncation=True, max_length=config.max_token_length)
                encoded["labels"] = encoded["input_ids"].copy()
                return encoded

            train_dataset = Dataset.from_list(train_records).map(tokenize, remove_columns=["organization_id", "messages"])
            eval_dataset = Dataset.from_list(eval_records).map(tokenize, remove_columns=["organization_id", "messages"])
            job.status, job.progress_percent = "training", 20.0

            worker = self
            class ProgressCallback(TrainerCallback):
                def on_log(self, args, state, control, logs=None, **kwargs):
                    if logs and "loss" in logs:
                        job.loss_history.append({"epoch": round(float(state.epoch or 0), 3), "step": state.global_step,
                            "train_loss": float(logs["loss"]), "timestamp": time.time()})
                        job.progress_percent = min(88.0, 20.0 + float(state.epoch or 0) / max(1, job.total_epochs) * 68.0)
                        job.current_epoch = min(job.total_epochs, max(1, int(float(state.epoch or 0))))
                def on_step_end(self, args, state, control, **kwargs):
                    if job_id in worker.cancelled_job_ids:
                        control.should_training_stop = True
                    return control

            training_args = dict(output_dir=str(config.checkpoints_dir / job_id), num_train_epochs=job.total_epochs,
                per_device_train_batch_size=int(hyperparameters.get("batchSize", hyperparameters.get("batch_size", 1))),
                per_device_eval_batch_size=1, gradient_accumulation_steps=4 if use_cuda else 1,
                learning_rate=float(hyperparameters.get("learningRate", hyperparameters.get("learning_rate", 2e-4))),
                logging_steps=1, save_strategy="no", report_to=[], fp16=use_cuda,
                max_steps=config.training_max_steps if config.training_max_steps > 0 else -1,
                remove_unused_columns=False)
            # transformers renamed this option; accept both the Colab latest build and older pinned deployments.
            strategy_key = "eval_strategy" if "eval_strategy" in inspect.signature(TrainingArguments).parameters else "evaluation_strategy"
            training_args[strategy_key] = "epoch"
            args = TrainingArguments(**training_args)
            trainer = Trainer(model=model, args=args, train_dataset=train_dataset, eval_dataset=eval_dataset,
                data_collator=DataCollatorForSeq2Seq(tokenizer=tokenizer, padding=True, label_pad_token_id=-100),
                callbacks=[ProgressCallback()])
            trainer.train()
            if job_id in self.cancelled_job_ids:
                return

            job.status, job.progress_percent = "evaluating", 92.0
            metrics = trainer.evaluate()
            job.final_loss = float(metrics.get("eval_loss", 0.0))
            job.eval_metrics = {"evaluation_samples": len(eval_records), "validation_loss": job.final_loss,
                "perplexity": float(min(1e6, math.exp(min(job.final_loss, 13)))),
                "evaluation_runtime_seconds": float(metrics.get("eval_runtime", 0.0))}
            checkpoint_dir, manifest = save_lora_checkpoint(organization_id, job_id, base_model_alias, model, tokenizer,
                hyperparameters, job.eval_metrics)
            job.checkpoint_path, job.checkpoint_manifest = str(checkpoint_dir), manifest.model_dump()
            job.status, job.progress_percent, job.completed_at = "completed", 100.0, time.time()
        except Exception as exc:
            job.status, job.error, job.completed_at = "failed", str(exc), time.time()
        finally:
            if model is not None:
                del model
            if trainer is not None:
                del trainer
            gc.collect()
            try:
                import torch
                if torch.cuda.is_available():
                    torch.cuda.empty_cache()
            except ImportError:
                pass


training_worker = TrainingWorker()
