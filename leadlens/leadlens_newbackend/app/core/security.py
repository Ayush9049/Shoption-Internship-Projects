import hashlib
import secrets
from datetime import datetime, timedelta, timezone
from typing import Any, Dict, Optional
import jwt
import bcrypt
from app.core.config import settings

def hash_password(password: str) -> str:
    """Hashes a plain text password using bcrypt."""
    pwd_bytes = password.encode('utf-8')
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(pwd_bytes, salt).decode('utf-8')


def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Verifies a plain text password against a stored bcrypt hash."""
    try:
        return bcrypt.checkpw(plain_password.encode('utf-8'), hashed_password.encode('utf-8'))
    except Exception:
        return False


def generate_setup_token() -> str:
    """
    Generates a cryptographically secure, random URL-safe setup token.
    This raw token is sent to the client in the setup invite email.
    """
    return secrets.token_urlsafe(32)


def generate_temporary_password(length: int = 12) -> str:
    """
    Generates a cryptographically secure 12-character temporary password.
    Mixes uppercase, lowercase, digits, and symbols while avoiding ambiguous characters (0, O, 1, l, I).
    """
    uppercase = "ABCDEFGHJKLMNPQRSTUVWXYZ"
    lowercase = "abcdefghijkmnpqrstuvwxyz"
    digits = "23456789"
    symbols = "@#$%&*!"
    all_chars = uppercase + lowercase + digits + symbols

    pwd = [
        secrets.choice(uppercase),
        secrets.choice(lowercase),
        secrets.choice(digits),
        secrets.choice(symbols),
    ]

    for _ in range(length - len(pwd)):
        pwd.append(secrets.choice(all_chars))

    # Fisher-Yates shuffle using secrets.randbelow
    for i in range(len(pwd) - 1, 0, -1):
        j = secrets.randbelow(i + 1)
        pwd[i], pwd[j] = pwd[j], pwd[i]

    return "".join(pwd)


def hash_token(token: str) -> str:
    """
    Hashes a setup token using SHA-256 for secure storage at rest in the setup_invites table.
    We never store raw tokens in the database.
    """
    return hashlib.sha256(token.encode("utf-8")).hexdigest()


from app.core.datetime_utils import now_ist

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None) -> str:
    """
    Creates a signed JWT access token for owner portal authentication.
    """
    to_encode = data.copy()
    now = now_ist()
    if expires_delta:
        expire = now + expires_delta
    else:
        expire = now + timedelta(minutes=settings.JWT_ACCESS_TOKEN_EXPIRE_MINUTES)
    
    to_encode.update({
        "exp": expire,
        "iat": now
    })
    encoded_jwt = jwt.encode(to_encode, settings.JWT_SECRET, algorithm=settings.JWT_ALGORITHM)
    return encoded_jwt


def decode_access_token(token: str) -> Dict[str, Any]:
    """
    Decodes and validates a JWT access token.
    Raises jwt.PyJWTError on failure.
    """
    payload = jwt.decode(token, settings.JWT_SECRET, algorithms=[settings.JWT_ALGORITHM])
    return payload
