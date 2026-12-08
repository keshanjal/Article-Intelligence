import os
import importlib.util
from dotenv import load_dotenv
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, declarative_base

load_dotenv()

DATABASE_URL = os.getenv("DATABASE_URL", "").strip()
if not DATABASE_URL:
    raise RuntimeError("DATABASE_URL is not set in .env or environment variables")

# Normalize scheme and pick installed driver (psycopg v3 or psycopg2)
use_psycopg3 = importlib.util.find_spec("psycopg") is not None
scheme = "postgresql+psycopg://" if use_psycopg3 else "postgresql://"

if DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = DATABASE_URL.replace("postgres://", scheme, 1)
elif DATABASE_URL.startswith("postgresql://") and use_psycopg3:
    DATABASE_URL = DATABASE_URL.replace("postgresql://", scheme, 1)

# Render's external host requires SSL
connect_args = {}
if "render.com" in DATABASE_URL and "sslmode=" not in DATABASE_URL:
    connect_args["sslmode"] = "require"

engine = create_engine(DATABASE_URL, pool_pre_ping=True, connect_args=connect_args)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()

def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()