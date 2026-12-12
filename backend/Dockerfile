# Build from the REPO ROOT:  docker build -f backend/Dockerfile -t code505-api .
FROM python:3.12-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 PIP_NO_CACHE_DIR=1
WORKDIR /app
# CPU-only torch from the official PyTorch CPU index (small image, no CUDA)
RUN pip install torch torchvision --index-url https://download.pytorch.org/whl/cpu
COPY backend/requirements.txt backend/requirements.txt
RUN pip install -r backend/requirements.txt
COPY backend/ backend/
COPY model/exported/model.torchscript.pt model/exported/model.torchscript.pt
COPY scripts/ scripts/
RUN useradd --create-home --uid 10001 app && mkdir -p /app/backend/data /app/data/feedback && chown -R app:app /app
USER app
ENV DATABASE_URL=sqlite:////app/backend/data/code505.db PORT=8000
EXPOSE 8000
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
  CMD python -c "import urllib.request,sys; sys.exit(0 if urllib.request.urlopen('http://localhost:8000/health',timeout=4).status==200 else 1)"
WORKDIR /app/backend
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT}"]
