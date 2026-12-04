from typing import Any, Dict
from starlette.exceptions import HTTPException
from starlette.requests import Request
from starlette.responses import JSONResponse
from starlette.routing import Route
from app.core.rate_limit import enforce_rate_limit
from app.core.security import (
    create_access_token,
    decode_access_token,
    extract_bearer_token,
    hash_password,
    validate_registration_input,
    verify_password,
)
from app.repositories.user_repository import (
    create_user,
    get_user_by_email,
    get_user_by_id,
    get_user_by_username,
    log_audit_event,
)


def require_current_user(request: Request) -> Dict[str, Any]:
    token = extract_bearer_token(request)
    claims = decode_access_token(token)
    user = get_user_by_id(claims["sub"])
    if not user or not user.get("is_active"):
        raise HTTPException(status_code=401, detail="User account not found or inactive.")
    return user


async def _parse_json_body(request: Request) -> Dict[str, Any]:
    try:
        data = await request.json()
        if not isinstance(data, dict):
            raise ValueError("Body must be a JSON object.")
        return data
    except Exception as exc:
        raise HTTPException(status_code=400, detail="Malformed JSON request body.") from exc


async def register_endpoint(request: Request) -> JSONResponse:
    enforce_rate_limit(request, scope="auth_register", max_requests=8, window_seconds=60)
    body = await _parse_json_body(request)

    email = str(body.get("email", "")).strip()
    username = str(body.get("username", "")).strip()
    password = str(body.get("password", ""))

    validation_error = validate_registration_input(email=email, username=username, password=password)
    if validation_error:
        return JSONResponse({"detail": validation_error}, status_code=422)

    if get_user_by_email(email):
        return JSONResponse({"detail": "An account with this email already exists."}, status_code=409)
    if get_user_by_username(username):
        return JSONResponse({"detail": "This username is already taken."}, status_code=409)

    pw_hash = hash_password(password)
    user = create_user(email=email, username=username, password_hash=pw_hash)
    token = create_access_token(user_id=user["id"], username=user["username"])

    client_ip = request.client.host if request.client else None
    log_audit_event(
        action="user.registered",
        resource_type="user",
        user_id=user["id"],
        resource_id=user["id"],
        ip_address=client_ip,
    )

    return JSONResponse(
        {
            "access_token": token,
            "token_type": "bearer",
            "user": {
                "id": user["id"],
                "email": user["email"],
                "username": user["username"],
                "created_at": user["created_at"].isoformat() if user.get("created_at") else None,
            },
        },
        status_code=201,
    )


async def login_endpoint(request: Request) -> JSONResponse:
    enforce_rate_limit(request, scope="auth_login", max_requests=10, window_seconds=60)
    body = await _parse_json_body(request)

    email = str(body.get("email", "")).strip().lower()
    password = str(body.get("password", ""))
    client_ip = request.client.host if request.client else None

    if not email or not password:
        return JSONResponse({"detail": "Email and password are required."}, status_code=422)

    user = get_user_by_email(email)
    if not user or not verify_password(password, user["password_hash"]):
        log_audit_event(
            action="user.login_failed",
            resource_type="user",
            ip_address=client_ip,
            details={"email": email},
        )
        return JSONResponse({"detail": "Invalid email or password."}, status_code=401)

    if not user.get("is_active"):
        return JSONResponse({"detail": "Account is disabled."}, status_code=403)

    token = create_access_token(user_id=user["id"], username=user["username"])
    log_audit_event(
        action="user.logged_in",
        resource_type="user",
        user_id=user["id"],
        resource_id=user["id"],
        ip_address=client_ip,
    )

    return JSONResponse(
        {
            "access_token": token,
            "token_type": "bearer",
            "user": {
                "id": user["id"],
                "email": user["email"],
                "username": user["username"],
            },
        }
    )


async def me_endpoint(request: Request) -> JSONResponse:
    user = require_current_user(request)
    return JSONResponse(
        {
            "id": user["id"],
            "email": user["email"],
            "username": user["username"],
            "is_active": bool(user["is_active"]),
            "created_at": user["created_at"].isoformat() if user.get("created_at") else None,
        }
    )


auth_routes = [
    Route("/auth/register", endpoint=register_endpoint, methods=["POST"]),
    Route("/auth/login", endpoint=login_endpoint, methods=["POST"]),
    Route("/auth/me", endpoint=me_endpoint, methods=["GET"]),
]