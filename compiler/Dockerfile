# Build context is this folder:
#   docker build -t latex-chat-compiler compiler

FROM python:3.12-slim
RUN apt-get update \
    && apt-get install -y --no-install-recommends texlive-latex-base texlive-lang-italian lmodern \
    && rm -rf /var/lib/apt/lists/*
COPY --from=ghcr.io/astral-sh/uv:0.12.0 /uv /bin/
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy
WORKDIR /app
# Manifests first, so the dependency layer is cached until they change
COPY pyproject.toml uv.lock ./
RUN uv sync --locked --no-dev
COPY latex_compiler ./latex_compiler

RUN useradd --system --no-create-home app
USER app
ENV PATH="/app/.venv/bin:$PATH"
EXPOSE 8000
CMD ["uvicorn", "latex_compiler.api:app", "--host", "0.0.0.0", "--port", "8000"]
