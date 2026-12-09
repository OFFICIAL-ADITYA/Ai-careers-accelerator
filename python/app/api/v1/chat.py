"""Internal FastAPI route for consented AI career assistant chat."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Request

from app.core.security import verify_internal_token
from app.schemas.chat import ChatRespondRequest, ChatRespondResponse
from app.services.chat_engine import generate_chat_reply

router = APIRouter(prefix="/chat", tags=["chat"], dependencies=[Depends(verify_internal_token)])


@router.post("/respond", response_model=ChatRespondResponse)
async def chat_respond_endpoint(
    payload: ChatRespondRequest, request: Request
) -> ChatRespondResponse:
    """Return a context-aware career coaching reply adhering to user consent."""
    llm_provider = getattr(request.app.state, "llm_provider", None)
    return await generate_chat_reply(payload, llm_provider=llm_provider)
