# Django, and Celery from the same image. The frontend is built by
# frontend/Dockerfile.

FROM python:3.12-slim AS app
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1
WORKDIR /app
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt
COPY manage.py ./
COPY accounts accounts/
COPY billing billing/
COPY contracts contracts/
COPY core core/
# Settings need a database named, though collecting files never opens it.
RUN SECRET_KEY=build-only DATABASE_URL=sqlite:///:memory: \
    python manage.py collectstatic --noinput
RUN useradd --system app && mkdir private_uploads && chown app private_uploads
USER app
EXPOSE 8000
CMD ["sh", "-c", "python manage.py migrate --noinput && exec daphne -b 0.0.0.0 -p 8000 core.asgi:application"]
