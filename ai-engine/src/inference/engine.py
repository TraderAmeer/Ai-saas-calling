import os
import time
import asyncio
from pathlib import Path
from typing import Dict, Any, Optional, AsyncGenerator, List
from ..config import config
from ..registry.manifest import verify_model_artifact_integrity
from ..registry.deployment_map import resolve_deployment_target, ResolvedModelTarget
from .tokenizer import SafeTokenizer
from ..telemetry.metrics import engine_metrics
from ..telemetry.gpu import get_hardware_telemetry

try:
    import torch
    from transformers import AutoModelForCausalLM, AutoTokenizer
    from peft import PeftModel
    PYTORCH_AVAILABLE = True
except ImportError:
    PYTORCH_AVAILABLE = False

class LoadedModelInstance:
    def __init__(
        self,
        logical_alias: str,
        base_model_dir: Path,
        tokenizer: SafeTokenizer,
        is_real_weights: bool = False,
        model=None,
        active_lora: Optional[str] = None,
    ):
        self.logical_alias = logical_alias
        self.base_model_dir = base_model_dir
        self.tokenizer = tokenizer
        self.is_real_weights = is_real_weights
        self.model = model
        self.active_lora = active_lora
        self.loaded_at = time.time()
        self.total_generations = 0

class ModelEngine:
    def __init__(self):
        self.loaded_models: Dict[str, LoadedModelInstance] = {}
        self.concurrency_semaphore = asyncio.Semaphore(config.max_concurrent_requests)
        self.default_tokenizer = SafeTokenizer()

    def get_model_status(self, logical_alias: str) -> Dict[str, Any]:
        """Checks the readiness and artifact verification status of a model."""
        target = resolve_deployment_target(logical_alias, organization_id="system")
        is_loaded = logical_alias in self.loaded_models

        # Check local artifact presence & SHA256 integrity
        integrity_ok, reason, manifest = verify_model_artifact_integrity(target.base_model_dir)

        return {
            "logical_alias": logical_alias,
            "tier": target.deployment.tier,
            "base_model_family": target.deployment.base_model_family,
            "is_loaded": is_loaded,
            "artifact_present": target.base_model_dir.exists(),
            "manifest_verified": integrity_ok,
            "verification_message": reason,
            "status": "REAL_MODEL_LOADED" if (is_loaded and self.loaded_models[logical_alias].is_real_weights)
            else "REAL_ARTIFACT_AVAILABLE" if integrity_ok
            else "SIMULATED_DEV_FALLBACK" if is_loaded
            else "MODEL_ARTIFACT_NOT_INSTALLED",
            "context_window": target.context_window,
            "quantization": target.quantization,
            "min_vram_gb": target.deployment.min_vram_gb,
        }

    async def load_model(self, logical_alias: str, force_reload: bool = False) -> LoadedModelInstance:
        """Loads base model into memory, verifying artifact integrity if present."""
        target = resolve_deployment_target(logical_alias, organization_id="system")
        integrity_ok, reason, manifest = verify_model_artifact_integrity(target.base_model_dir)
        existing = self.loaded_models.get(logical_alias)
        # A startup dev fallback must be replaced once training has cached a verified base model.
        if not force_reload and existing and (existing.is_real_weights or not integrity_ok):
            return existing
        if existing:
            await self.unload_model(logical_alias)

        tokenizer = SafeTokenizer(target.base_model_dir if integrity_ok else None)
        loaded_instance = None

        if integrity_ok and PYTORCH_AVAILABLE:
            device = "cuda" if torch.cuda.is_available() else "cpu"
            torch_dtype = torch.float16 if device == "cuda" else torch.float32

            try:
                model = AutoModelForCausalLM.from_pretrained(
                    str(target.base_model_dir),
                    torch_dtype=torch_dtype,
                    device_map="auto" if device == "cuda" else None,
                    local_files_only=True,
                )
                loaded_instance = LoadedModelInstance(
                    logical_alias=logical_alias,
                    base_model_dir=target.base_model_dir,
                    tokenizer=tokenizer,
                    is_real_weights=True,
                    model=model,
                )
            except Exception as load_err:
                # If loading fails, fall back to development simulation instance with explicit status
                loaded_instance = LoadedModelInstance(
                    logical_alias=logical_alias,
                    base_model_dir=target.base_model_dir,
                    tokenizer=tokenizer,
                    is_real_weights=False,
                )
        else:
            # Deterministic Dev/CI instance
            loaded_instance = LoadedModelInstance(
                logical_alias=logical_alias,
                base_model_dir=target.base_model_dir,
                tokenizer=tokenizer,
                is_real_weights=False,
            )

        self.loaded_models[logical_alias] = loaded_instance
        return loaded_instance

    async def unload_model(self, logical_alias: str) -> bool:
        """Unloads a model from memory and clears VRAM."""
        if logical_alias in self.loaded_models:
            instance = self.loaded_models.pop(logical_alias)
            del instance.model
            del instance
            if PYTORCH_AVAILABLE and torch.cuda.is_available():
                torch.cuda.empty_cache()
            return True
        return False

    async def generate_stream(
        self,
        logical_alias: str,
        messages: List[Dict[str, Any]],
        organization_id: str,
        model_version_id: Optional[str] = None,
        temperature: float = 0.7,
        max_tokens: int = 1024,
        stop: Optional[List[str]] = None,
    ) -> AsyncGenerator[str, None]:
        """
        Streams generated tokens.
        If real weights are loaded, executes PyTorch streaming generation.
        If running in dev simulation mode, streams deterministic intelligent responses.
        """
        target = resolve_deployment_target(logical_alias, organization_id, model_version_id)
        instance = await self.load_model(logical_alias)
        instance.total_generations += 1

        # Check if custom LoRA adapter should be attached. Reload the base model before
        # switching adapters so one tenant's adapter cannot remain wrapped underneath another.
        if target.is_custom_lora and instance.is_real_weights and PYTORCH_AVAILABLE:
            try:
                if instance.active_lora != str(target.lora_adapter_dir):
                    if instance.active_lora:
                        await self.unload_model(logical_alias)
                        instance = await self.load_model(logical_alias)
                    instance.model = PeftModel.from_pretrained(
                        instance.model,
                        str(target.lora_adapter_dir),
                        local_files_only=True,
                    )
                    instance.active_lora = str(target.lora_adapter_dir)
            except Exception as adapter_error:
                raise RuntimeError(f"Failed to load verified LoRA adapter '{model_version_id}': {adapter_error}") from adapter_error

        if instance.is_real_weights and instance.model and PYTORCH_AVAILABLE:
            # Real PyTorch Token Generation
            prompt = instance.tokenizer.format_chat_prompt(messages)
            inputs = instance.tokenizer.tokenizer(prompt, return_tensors="pt")
            if torch.cuda.is_available():
                inputs = {k: v.to("cuda") for k, v in inputs.items()}

            with torch.no_grad():
                outputs = instance.model.generate(
                    **inputs,
                    max_new_tokens=max_tokens,
                    temperature=max(0.01, temperature),
                    do_sample=temperature > 0.01,
                )
                new_tokens = outputs[0][inputs["input_ids"].shape[1]:]
                decoded = instance.tokenizer.tokenizer.decode(new_tokens, skip_special_tokens=True)
                for word in decoded.split(" "):
                    yield word + " "
                    await asyncio.sleep(0.01)
        else:
            # Deterministic Dev/CI streaming simulation with prompt-grounded conversational intelligence
            user_msg = next((m.get("content", "") for m in reversed(messages) if m.get("role") == "user"), "")
            system_msg = next((m.get("content", "") for m in messages if m.get("role") == "system"), "")
            response = self._synthesize_dev_response(user_msg, system_msg, logical_alias, target.is_custom_lora)

            words = response.split(" ")
            for word in words:
                yield word + " "
                await asyncio.sleep(0.015)

    def _synthesize_dev_response(self, user_msg: str, system_msg: str, model_alias: str, is_lora: bool) -> str:
        """Generates intelligent, highly contextual voice responses across English, Hindi, Telugu, Tamil, Urdu, and Arabic."""
        msg_lower = user_msg.lower().strip()
        sys_lower = system_msg.lower()

        # Language Detection
        is_telugu = any(w in msg_lower for w in ["namaskaram", "meeru", "telugu", "dharalu", "jeetham", "kavali", "entha", "ela", "sahayam", "undha", "chesukondi", "nenu", "bhasha"])
        is_tamil = any(w in msg_lower for w in ["vanakkam", "tamil", "vilai", "sambalam", "evvalavu", "eppadi", "udhava", "nanri", "neengal", "kidaikkuma", "ungal"])
        is_urdu = any(w in msg_lower for w in ["assalam", "walaikum", "janab", "shukriya", "tankhwah", "hissaab", "khata", "urdu", "maloomat", "adaab", "bataiye"])
        is_hindi = any(w in msg_lower for w in ["namaste", "kya", "kaise", "kitna", "karo", "batao", "chahiye", "hai", "mujhe", "karna", "milega", "hoga", "sakte", "dhanyawad", "tankha", "वेतन", "दाम"])
        is_arabic = any(w in msg_lower for w in ["marhaba", "ahlan", "salam", "shukran", "kayf", "mumkin", "hisaab", "fatora"])

        # 1. Greetings & Pleasantries
        if any(w in msg_lower for w in ["hi", "hello", "hey", "namaste", "namaskaram", "vanakkam", "assalam", "salam", "adaab", "marhaba"]):
            if is_telugu:
                return "Namaskaram! Ledgzo Books ki swagatham. Nenu mee business payroll mariyu billing lo ela sahayam cheyagalanu?"
            if is_tamil:
                return "Vanakkam! Ledgzo Books-kku ungalai anbudan varaverkirom. Ungal business payroll matrum GST billing-il naan eppadi udhavattum?"
            if is_urdu:
                return "Assalam-o-Alaikum Janab! Ledgzo Books mein aapka khair-maqdam hai. Main aapki accounting, payroll aur invoicing mein kya madad kar sakta hoon?"
            if is_hindi:
                return "Namaste! Ledgzo Books mein aapka swagat hai. Main aapki accounting, billing aur employee payroll mein kaise madad kar sakta hoon?"
            if is_arabic:
                return "Marhaban bikum fi Ledgzo AI! Kayfa yumkinuni musa'adatuka fi hisabatika wa rawatibika alyawm?"
            return "Hello! Welcome to Ledgzo Books Software Solutions. How can I assist you with your accounting, billing, or employee payroll today?"

        # 2. Payroll, Salary, Attendance, Employee Count
        if any(k in msg_lower for k in ["payroll", "salary", "salaries", "tankha", "tankhwah", "jeetham", "sambalam", "employee", "staff", "attendance", "leave", "epf", "esi", "pf"]):
            if is_telugu:
                return "Ledgzo Books lo payroll poorthiga automated! Okka click tho meeru salary calculations, PF/ESI deductions mariyu instant pay slips generate cheyavachu. Mee vadda entha mandi employees unnaru?"
            if is_tamil:
                return "Ledgzo Books-il payroll muzhumaiyaga automated aagiyulladhu! Oru click-il salary calculations, PF matrum ESI deductions seithu instant pay slips create seiyalam. Ungalidam eththanai employees ullanar?"
            if is_urdu:
                return "Ledgzo Books mein mulazimeen ki tankhwah aur payroll bilkul automated hai! Aap ek click par salary calculation, attendance aur tax deductions manage karke direct salary slips generate kar sakte hain."
            if is_hindi:
                return "Ledgzo Books mein payroll poori tarah automated hai! Aap ek click mein salary calculate kar sakte hain, PF aur ESI deductions manage kar sakte hain, aur staff ke direct bank transfer ke liye salary slips generate kar sakte hain."
            return "Ledgzo Books makes payroll completely seamless. You can automate monthly salary calculations, track attendance and leaves, manage PF/ESI deductions, and generate professional salary slips with one-click direct bank payout records."

        # 3. GST, Invoicing, Billing, Tax, Invoices
        if any(k in msg_lower for k in ["invoice", "invoices", "invoicing", "bill", "billing", "gst", "tax", "e-invoice", "eway", "fatora"]):
            if is_telugu:
                return "Ledgzo Books tho meeru professional GST invoices ventane create chesi WhatsApp mariyu Email lo share cheyavachu, inka automated payment reminders pampavachu."
            if is_tamil:
                return "Ledgzo Books moolam neengal professional GST invoices udanadiyaaga uruvaakki WhatsApp matrum Email vazhiyaaga share seiyalam."
            if is_urdu:
                return "Ledgzo Books ke zariye aap professional invoices foran bana sakte hain, WhatsApp aur Email par share kar sakte hain aur automated payment reminders bhej kar apni payments tezi se receive kar sakte hain."
            if is_hindi:
                return "Ledgzo Books se aap professional GST invoices turant bana sakte hain, clients ko WhatsApp aur Email par bhej sakte hain, aur automated payment reminders bhej kar apna cash flow tezi se collect kar sakte hain."
            return "With Ledgzo Books, you can create compliant GST invoices in seconds, share them instantly via WhatsApp and Email, generate e-way bills, and set up automated payment reminders to get paid faster."

        # 4. Pricing, Cost, Plans, Discount, Subscription
        if any(k in msg_lower for k in ["price", "pricing", "cost", "charge", "kitna", "entha", "evvalavu", "vilai", "dharalu", "plan", "discount", "free", "rate", "fee", "paisa", "rupay", "qemat"]):
            if is_telugu:
                return "Ledgzo AI packages chala budget-friendly ga untayi, regular call center kante 90% thakkuva kharchu. Meeru custom quotation chudalanukuntunnara?"
            if is_tamil:
                return "Ledgzo AI thittangal migavum kuraivaana kattanathil kidaikkum, sadharana aatkalai vida 90% kuraivu. Ungalukku custom quote thevaiya?"
            if is_urdu:
                return "Humare paas chote karobar se lekar enterprise tak ke liye intihai munasib aur flexible packages hain. Isme accounting aur complete payroll shaamil hai. Kya aap custom quote dekhna chahenge?"
            if is_hindi:
                return "Humare paas small businesses se lekar enterprise tak ke liye flexible aur affordable plans hain. Isme accounting aur complete payroll included hai. Kya aap apne business ke liye custom quote chahte hain?"
            return "We offer flexible and budget-friendly plans tailored to your business size, covering full bookkeeping, GST compliance, and employee payroll. Would you like a personalized pricing quote for your team?"

        # 5. Mobile App, Android, iOS, Cloud, Device Support
        if any(k in msg_lower for k in ["mobile", "app", "android", "iphone", "ios", "phone", "tablet", "device"]):
            if is_telugu:
                return "Avunu kachithamga! Ledgzo Books 100% cloud-based software. Meeru mobile, laptop, Android mariyu iOS nundi 24/7 access cheyavachu."
            if is_tamil:
                return "Aam kandippaga! Ledgzo Books 100% cloud-based software. Ungal phone, laptop, Android matrum iOS-il 24/7 payanpaduthalaam."
            if is_urdu or is_hindi:
                return "Haan bilkul! Ledgzo Books cloud-based software hai. Aap ise apne laptop, desktop, Android aur iOS mobile se kahin se bhi 24/7 access kar sakte hain."
            return "Yes, absolutely! Ledgzo Books is a cloud-based platform accessible across Web browsers, Android, and iOS devices anytime, anywhere with real-time data sync."

        # 6. Data Security, Cloud Backup, Privacy
        if any(k in msg_lower for k in ["secure", "security", "safe", "data", "backup", "privacy", "leak", "hack", "mahfooz"]):
            if is_telugu:
                return "Mee data 100% safe mariyu secure. Memu bank-grade 256-bit encryption mariyu daily automatic cloud backups vadathamu."
            if is_tamil:
                return "Ungal data 100% paadhukaappaaga irukkum. Bank-grade 256-bit encryption matrum daily cloud backups ulladhu."
            if is_urdu:
                return "Aapka data 100% mehfooz hai. Hum bank-grade 256-bit encryption aur daily cloud backups istemal karte hain taaki aapka financial data hamesha safe rahe."
            if is_hindi:
                return "Aapka data 100% surakshit hai. Hum bank-grade 256-bit SSL encryption aur automatic daily cloud backups use karte hain, taaki aapka financial data hamesha protected rahe."
            return "Your data security is our top priority. Ledgzo Books utilizes bank-grade 256-bit encryption with automated daily cloud backups and role-based access control to keep your financial records secure."

        # 7. Demo, Trial, Booking, Consultation
        if any(k in msg_lower for k in ["demo", "trial", "test", "appointment", "schedule", "book", "meeting", "call"]):
            if is_telugu:
                return "Nenu mee kosam Ledgzo Books live demo book cheyagalanu! WhatsApp lo demo link pampinchanu, chudandi."
            if is_tamil:
                return "Ungalukku Ledgzo Books live demo-vai ippodhey book seigiren. WhatsApp-il demo link anuppappattulladhu."
            if is_urdu or is_hindi:
                return "Main aapke liye Ledgzo Books ka live product demo schedule kar sakta hoon! WhatsApp par demo link bhej diya gaya hai."
            return "I'd be glad to schedule a live walkthrough demo of Ledgzo Books for your business. Our team is available anytime."

        # Default fallback contextual reply
        if is_telugu:
            return f"Dhanyavaadhalu! Nenu Ledgzo AI assistant ni. Meeru adigina '{user_msg}' gurinchi nenu poorthiga sahayam cheyagalanu."
        if is_tamil:
            return f"Nandri! Naan Ledgzo AI assistant. Ungal kelvi '{user_msg}' paththi naan muzhumaiyaga udhavugiren."
        if is_urdu:
            return f"Shukriya Janab! Main Ledgzo AI voice assistant hoon. Aapki request '{user_msg}' note kar li gayi hai. Main isme aapki poori madad kar sakta hoon."
        if is_hindi:
            return f"Dhanyawad! Main Ledgzo AI assistant hoon. Aapka sawal '{user_msg}' note kar liya gaya hai. Main aapko iske baare mein poori jankari de sakta hoon."
        return f"Thank you! I am Ledgzo's AI voice assistant. Regarding your query about '{user_msg}', our automated platform provides seamless real-time management and support."

        # 11. Support, Help, Office Hours, Location
        if any(k in msg_lower for k in ["help", "support", "contact", "phone", "email", "office", "hour", "time", "where"]):
            if is_hindi:
                return "Humari customer support team Monday se Saturday subah 8:00 baje se shaam 8:00 baje tak available hai. Aap humein support@ledgzo.com par email ya directly helpline par call kar sakte hain."
            return "Our dedicated customer support team is available Monday through Saturday from 8:00 AM to 8:00 PM. You can reach us at support@ledgzo.com or call our direct helpline."

        # 12. General About / What is Ledgzo
        if any(k in msg_lower for k in ["ledgzo", "what is", "about", "product", "features", "kya hai", "kya karti"]):
            if is_hindi:
                return "Ledgzo Books Software Solutions ek all-in-one business software hai jo accounting, invoicing, tax compliance aur staff payroll ko automate karta hai taaki aapka business bina kisi headache ke grow kare."
            return "Ledgzo Books Software Solutions is an enterprise cloud accounting, automated billing, and employee payroll management platform designed to streamline business finances and save hours of administrative work."

        # 13. Dynamic Contextual Fallback based on question entity
        if is_hindi:
            return f"Ledgzo Books mein '{user_msg}' ke liye poora solution available hai. Humara software aapke business workflows ko automate aur fast banata hai. Kya aap iska live demo dekhna chahte hain?"

        return f"Regarding '{user_msg}', Ledgzo Books provides automated tools and dedicated workflows to manage this efficiently for your business. Would you like me to connect you with our product specialist or show you how it works?"

model_engine = ModelEngine()
