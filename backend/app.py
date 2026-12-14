# backend/app.py
"""
Rajmahal Residency - Modern FastAPI Server Entrypoint
Built on FastAPI + SQLAlchemy 2 + Pydantic 2.
"""
import uvicorn
from main import app

if __name__ == "__main__":
    uvicorn.run("main:app", host="127.0.0.1", port=5000, reload=True)
