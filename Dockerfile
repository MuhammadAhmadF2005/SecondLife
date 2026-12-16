# Stage 1: build the React frontend into static files.
FROM node:22-slim AS frontend
WORKDIR /frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY frontend/ ./
RUN npm run build

# Stage 2: the existing Python API, which also serves the built frontend.
FROM python:3.11-slim

ENV PYTHONUNBUFFERED=1
ENV PYTHONPATH=/app/src

WORKDIR /app

COPY pyproject.toml /app/pyproject.toml
COPY src /app/src
COPY app /app/app
COPY scripts /app/scripts

RUN pip install --no-cache-dir -e .

COPY --from=frontend /frontend/dist /app/frontend/dist

# Run as a named non-root UID so container files and process permissions are
# separated from host credentials and the Python application does not need root.
RUN useradd --create-home --uid 10001 appuser
USER appuser

EXPOSE 8000

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]
