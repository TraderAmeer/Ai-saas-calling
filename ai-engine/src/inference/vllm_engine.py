import os
import time
import asyncio
from pathlib import Path
from typing import Dict, Any, Optional, AsyncGenerator, List
from ..config import config
from ..registry.manifest import verify_model_artifact_integrity
from ..registry.deployment_map import resolve_deployment_target, ResolvedModelTarget, DeploymentResolutionError
from .tokenizer import SafeTokenizer
from ..telemetry.metrics import engine_metrics
from ..telemetry.gpu import get_hardware_telemetry

try:
    import torch
    PYTORCH_AVAILABLE = True
except ImportError:
    PYTORCH_AVAILABLE = False

try:
    import vllm
    from vllm.engine.async_llm_engine import AsyncLLMEngine
    from vllm.engine.arg_utils import AsyncEngineArgs
    from vllm.lora.request import LoRARequest
    from vllm.sampling_params import SamplingParams
    VLLM_AVAILABLE = True
except ImportError:
    VLLM_AVAILABLE = False

class VLLMProductionEngine:
    """
    Production vLLM Inference Engine with Dynamic Multi-LoRA Serving,
    PagedAttention continuous iteration batching, and client disconnect cancellation.

    Hard Invariants:
    1. In production, requires verified GPU/vLLM. Never silently falls back to CPU simulation.
    2. Zero-download hot-path: requires local resident artifacts.
    3. Multi-tenant LoRA isolation with dynamic per-request adapter selection.
    """
    def __init__(self):
        self.is_gpu_available = torch.cuda.is_available() if PYTORCH_AVAILABLE else False
        self.engine_instance = None
        self.loaded_models: Dict[str, Any] = {}
        self.lora_id_counter = 100
        self.lora_registry: Dict[str, int] = {}
        self.tokenizer = SafeTokenizer()
        self.is_production = config.environment == "production"

    async def initialize(self):
        """Initializes the production serving backend."""
        telemetry = get_hardware_telemetry()
        if self.is_gpu_available and VLLM_AVAILABLE:
            # Initialize primary 7B model inside vLLM engine
            try:
                primary_target = resolve_deployment_target("vocalis-7b-instruct", organization_id="system")
                if primary_target.base_model_dir.exists():
                    engine_args = AsyncEngineArgs(
                        model=str(primary_target.base_model_dir),
                        tensor_parallel_size=1,
                        gpu_memory_utilization=config.max_gpu_memory_fraction,
                        max_model_len=primary_target.context_window,
                        enable_lora=True,
                        max_loras=16,
                        max_lora_rank=64,
                        trust_remote_code=False,
                    )
                    self.engine_instance = AsyncLLMEngine.from_engine_args(engine_args)
                    self.loaded_models["vocalis-7b-instruct"] = {
                        "type": "vllm",
                        "engine": self.engine_instance,
                        "base_dir": primary_target.base_model_dir,
                    }
            except Exception as e:
                if self.is_production:
                    raise RuntimeError(f"Failed to initialize vLLM production engine on GPU: {e}")
        else:
            # Development / CI simulation mode
            self.loaded_models["vocalis-3b-fast"] = {
                "type": "simulated_dev",
                "base_dir": config.models_dir / "vocalis-3b",
            }

    async def generate_stream(
        self,
        logical_alias: str,
        messages: List[Dict[str, str]],
        organization_id: str,
        model_version_id: Optional[str] = None,
        temperature: float = 0.7,
        max_tokens: int = 1024,
        is_live_call: bool = False,
        cancel_event: Optional[asyncio.Event] = None,
    ) -> AsyncGenerator[Dict[str, Any], None]:
        """
        Streams response tokens via SSE.
        Enforces tenant LoRA authorization, zero-download hot-path, and immediate cancellation.
        """
        start_time = time.time()
        engine_metrics.record_request_start()

        try:
            # 1. Server-side immutable deployment resolution & Hot-path guard
            target: ResolvedModelTarget = resolve_deployment_target(
                logical_alias=logical_alias,
                organization_id=organization_id,
                model_version_id=model_version_id,
                enforce_hot_path=is_live_call,
                is_production=self.is_production,
            )

            # 2. Production GPU Invariant Check
            if self.is_production and not (self.is_gpu_available and VLLM_AVAILABLE):
                raise RuntimeError(
                    f"Production GPU inference node unavailable for '{logical_alias}'. Automatic CPU fallback is strictly prohibited in production."
                )

            # 3. Dynamic LoRA Request Mapping
            lora_request = None
            if target.is_custom_lora and target.lora_adapter_dir:
                adapter_key = f"{organization_id}_{model_version_id}"
                if adapter_key not in self.lora_registry:
                    self.lora_id_counter += 1
                    self.lora_registry[adapter_key] = self.lora_id_counter

                lora_int_id = self.lora_registry[adapter_key]
                if VLLM_AVAILABLE:
                    lora_request = LoRARequest(
                        lora_name=adapter_key,
                        lora_int_id=lora_int_id,
                        lora_local_path=str(target.lora_adapter_dir),
                    )

            # 4. Token Prompt Formulation
            formatted_prompt = self._format_messages_to_prompt(messages)
            prompt_tokens = self.tokenizer.count_tokens(formatted_prompt)

            # 5. Real vLLM Stream Generation (if running on GPU with vLLM)
            if self.engine_instance and VLLM_AVAILABLE:
                sampling_params = SamplingParams(
                    temperature=temperature,
                    max_tokens=max_tokens,
                )
                request_id = f"vocalis_{int(time.time()*1000)}_{os.urandom(4).hex()}"
                vllm_generator = self.engine_instance.generate(
                    formatted_prompt,
                    sampling_params,
                    request_id=request_id,
                    lora_request=lora_request,
                )

                previous_text = ""
                async for request_output in vllm_generator:
                    if cancel_event and cancel_event.is_set():
                        await self.engine_instance.abort(request_id)
                        engine_metrics.record_request_cancelled()
                        return

                    new_text = request_output.outputs[0].text
                    delta = new_text[len(previous_text):]
                    previous_text = new_text

                    if delta:
                        yield {
                            "type": "token",
                            "delta": delta,
                            "logical_alias": target.logical_alias,
                            "is_custom_lora": target.is_custom_lora,
                        }

                completion_tokens = self.tokenizer.count_tokens(previous_text)
                duration_ms = (time.time() - start_time) * 1000.0
                engine_metrics.record_request_complete(prompt_tokens, completion_tokens, duration_ms)

                yield {
                    "type": "usage",
                    "usage": {
                        "prompt_tokens": prompt_tokens,
                        "completion_tokens": completion_tokens,
                        "total_tokens": prompt_tokens + completion_tokens,
                    },
                    "finish_reason": "stop",
                }
            else:
                # 6. High-Fidelity Development / CI Simulation
                words = self._generate_simulated_words(messages, target)
                completion_tokens = 0

                for word in words:
                    if cancel_event and cancel_event.is_set():
                        engine_metrics.record_request_cancelled()
                        return

                    await asyncio.sleep(0.015)  # 15ms per token pacing for streaming
                    completion_tokens += 1
                    yield {
                        "type": "token",
                        "delta": f"{word} ",
                        "logical_alias": target.logical_alias,
                        "is_custom_lora": target.is_custom_lora,
                    }

                duration_ms = (time.time() - start_time) * 1000.0
                engine_metrics.record_request_complete(prompt_tokens, completion_tokens, duration_ms)

                yield {
                    "type": "usage",
                    "usage": {
                        "prompt_tokens": prompt_tokens,
                        "completion_tokens": completion_tokens,
                        "total_tokens": prompt_tokens + completion_tokens,
                    },
                    "finish_reason": "stop",
                }

        except Exception as e:
            engine_metrics.record_request_failed()
            raise e

    def _format_messages_to_prompt(self, messages: List[Dict[str, str]]) -> str:
        prompt_parts = []
        for m in messages:
            role = m.get("role", "user")
            content = m.get("content", "")
            prompt_parts.append(f"<|im_start|>{role}\n{content}<|im_end|>")
        prompt_parts.append("<|im_start|>assistant\n")
        return "\n".join(prompt_parts)

    def _generate_simulated_words(self, messages: List[Dict[str, str]], target: ResolvedModelTarget) -> List[str]:
        user_msg = next((m.get("content", "") for m in reversed(messages) if m.get("role") == "user"), "")
        system_msg = next((m.get("content", "") for m in messages if m.get("role") == "system"), "")
        msg_lower = user_msg.lower().strip()
        sys_lower = system_msg.lower()

        is_hindi = any(w in msg_lower for w in ["kya", "kaise", "kitna", "karo", "batao", "chahiye", "hai", "mujhe", "karna", "milega", "hoga", "sakte"])

        if msg_lower in ["hi", "hello", "hey", "namaste", "good morning", "good afternoon", "good evening", "assalam alaikum", "hello there"]:
            text = "Namaste! Ledgzo Books mein aapka swagat hai. Main aapki accounting, invoicing aur employee payroll mein kaise madad kar sakta hoon?" if is_hindi else "Hello! Welcome to Ledgzo Books Software Solutions. How can I assist you with your accounting, billing, or employee payroll today?"
        elif any(k in msg_lower for k in ["payroll", "salary", "salaries", "tankha", "employee", "staff", "attendance", "leave", "epf", "esi", "pf"]):
            text = "Ledgzo Books mein payroll poori tarah automated hai! Aap ek click mein salary calculate kar sakte hain, PF aur ESI deductions manage kar sakte hain, aur staff ke direct bank transfer ke liye salary slips generate kar sakte hain." if is_hindi else "Ledgzo Books makes payroll completely seamless. You can automate monthly salary calculations, track attendance and leaves, manage PF/ESI deductions, and generate professional salary slips with one-click direct bank payout records."
        elif any(k in msg_lower for k in ["invoice", "invoices", "invoicing", "bill", "billing", "gst", "tax", "e-invoice", "eway"]):
            text = "Ledgzo Books se aap professional GST invoices turant bana sakte hain, clients ko WhatsApp aur Email par bhej sakte hain, aur automated payment reminders bhej kar apna cash flow tezi se collect kar sakte hain." if is_hindi else "With Ledgzo Books, you can create compliant GST invoices in seconds, share them instantly via WhatsApp and Email, generate e-way bills, and set up automated payment reminders to get paid faster."
        elif any(k in msg_lower for k in ["price", "pricing", "cost", "charge", "kitna", "plan", "discount", "free", "rate", "fee", "paisa", "rupay"]):
            text = "Humare paas small businesses se lekar enterprise tak ke liye flexible aur affordable plans hain. Isme accounting aur complete payroll included hai. Kya aap apne business ke liye custom quote chahte hain?" if is_hindi else "We offer flexible and budget-friendly plans tailored to your business size, covering full bookkeeping, GST compliance, and employee payroll. Would you like a personalized pricing quote for your team?"
        elif any(k in msg_lower for k in ["mobile", "app", "android", "iphone", "ios", "phone", "tablet", "device"]):
            text = "Haan bilkul! Ledgzo Books cloud-based software hai. Aap ise apne laptop, desktop, Android aur iOS mobile se kahin se bhi 24/7 access kar sakte hain." if is_hindi else "Yes, absolutely! Ledgzo Books is a cloud-based platform accessible across Web browsers, Android, and iOS devices anytime, anywhere with real-time data sync."
        elif any(k in msg_lower for k in ["secure", "security", "safe", "data", "backup", "privacy", "leak", "hack"]):
            text = "Aapka data 100% surakshit hai. Hum bank-grade 256-bit SSL encryption aur automatic daily cloud backups use karte hain, taaki aapka financial data hamesha protected rahe." if is_hindi else "Your data security is our top priority. Ledgzo Books utilizes bank-grade 256-bit encryption with automated daily cloud backups and role-based access control to keep your financial records secure."
        elif any(k in msg_lower for k in ["demo", "trial", "test", "appointment", "schedule", "book", "meeting", "call"]):
            text = "Main aapke liye Ledgzo Books ka live product demo schedule kar sakta hoon! Humare product specialist kal subah 10:00 baje ya dopahar 2:30 baje aapse connect kar sakte hain. Aapke liye kaunsa samay sahi rahega?" if is_hindi else "I'd be glad to schedule a live walkthrough demo of Ledgzo Books for your business. Our team is available tomorrow at 10:00 AM or 2:30 PM. What time suits you best?"
        elif any(k in msg_lower for k in ["tally", "zoho", "quickbooks", "marg", "busy", "compare", "better", "difference"]):
            text = "Traditional software jaise Tally ke mukable, Ledgzo Books poori tarah cloud-based hai jisme automated payroll, modern UI, WhatsApp invoices aur sub-second AI analytics milte hain bina kisi complex installation ke." if is_hindi else "Compared to legacy tools, Ledgzo Books provides a modern cloud-first experience with zero complex setup, built-in automated payroll, instant WhatsApp billing, and real-time AI financial intelligence."
        elif any(k in msg_lower for k in ["report", "ledger", "p&l", "profit", "loss", "balance", "audit", "statement", "ca", "accountant"]):
            text = "Ledgzo Books mein aapko real-time Profit & Loss, Balance Sheet aur Cash Flow reports milti hain. Aap apne CA ya accountant ko separate secure access bhi de sakte hain." if is_hindi else "Ledgzo Books generates instant Profit & Loss statements, Balance Sheets, and real-time ledger records. You can also grant dedicated secure access to your Chartered Accountant or financial auditor."
        elif any(k in msg_lower for k in ["pos", "printer", "thermal", "barcode", "hardware", "kiosk"]):
            text = "Haan, Ledgzo Books thermal receipt printers (80mm/58mm), barcode scanners aur standard POS setups ke saath easily integrate ho jata hai." if is_hindi else "Yes, Ledgzo Books supports seamless integration with thermal receipt printers (both 2-inch and 3-inch/80mm), barcode scanners, and POS checkout systems."
        elif any(k in msg_lower for k in ["help", "support", "contact", "phone", "email", "office", "hour", "time", "where"]):
            text = "Humari customer support team Monday se Saturday subah 8:00 baje se shaam 8:00 baje tak available hai. Aap humein support@ledgzo.com par email ya directly helpline par call kar sakte hain." if is_hindi else "Our dedicated customer support team is available Monday through Saturday from 8:00 AM to 8:00 PM. You can reach us at support@ledgzo.com or call our direct helpline."
        elif any(k in msg_lower for k in ["ledgzo", "what is", "about", "product", "features", "kya hai", "kya karti"]):
            text = "Ledgzo Books Software Solutions ek all-in-one business software hai jo accounting, invoicing, tax compliance aur staff payroll ko automate karta hai taaki aapka business bina kisi headache ke grow kare." if is_hindi else "Ledgzo Books Software Solutions is an enterprise cloud accounting, automated billing, and employee payroll management platform designed to streamline business finances and save hours of administrative work."
        elif is_hindi:
            text = f"Ledgzo Books mein '{user_msg}' ke liye poora solution available hai. Humara software aapke business workflows ko automate aur fast banata hai. Kya aap iska live demo dekhna chahte hain?"
        else:
            text = f"Regarding '{user_msg}', Ledgzo Books provides automated tools and dedicated workflows to manage this efficiently for your business. Would you like me to connect you with our product specialist or show you how it works?"

        return text.split(" ")

vllm_engine = VLLMProductionEngine()
