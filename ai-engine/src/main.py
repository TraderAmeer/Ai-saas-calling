from contextlib import asynccontextmanager
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from src.config import config
from src.api.routes_generate import router as generate_router
from src.api.routes_models import router as models_router
from src.api.routes_training import router as training_router
from src.api.routes_benchmark import router as benchmark_router
from src.inference.engine import model_engine
from src.inference.vllm_engine import vllm_engine

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Warmup / Startup Hook
    try:
        await model_engine.load_model("vocalis-3b-fast")
        await vllm_engine.initialize()
    except Exception:
        pass
    yield
    # Shutdown Hook
    for alias in list(model_engine.loaded_models.keys()):
        await model_engine.unload_model(alias)

app = FastAPI(
    title="Vocalis Self-Hosted AI Engine",
    version="1.0.0",
    description="Dedicated self-hosted high-throughput LLM inference, vLLM serving, and LoRA training microservice.",
    lifespan=lifespan,
)

# CORS Policy
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Exception Handler
@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    return JSONResponse(
        status_code=500,
        content={"error": {"code": "INTERNAL_AI_ENGINE_ERROR", "message": str(exc)}},
    )

# Mount Routes under /v1 and root
app.include_router(generate_router, prefix="/v1")
app.include_router(models_router, prefix="/v1")
app.include_router(training_router, prefix="/v1")
app.include_router(benchmark_router, prefix="/v1")

@app.get("/")
async def root():
    return {
        "status": "ok",
        "service": "vocalis-ai-engine",
        "version": "1.0.0",
        "docs": "/docs",
        "health": "/health",
    }

@app.get("/health")
async def root_health():
    return {"status": "ok", "service": "vocalis-ai-engine", "version": "1.0.0"}

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host=config.host, port=config.port)
