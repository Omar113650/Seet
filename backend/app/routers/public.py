"""Public endpoints for the marketing website: lead capture (Contact & Portfolio) and editorial articles."""

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import Lead
from ..serializers import lead_out

router = APIRouter(prefix="/api/public", tags=["public"])


class LeadIn(BaseModel):
    full_name: str = Field(default="", max_length=200)
    email: str = Field(min_length=5, max_length=320, pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
    phone: str = Field(default="", max_length=60)
    message: str = Field(default="", max_length=2000)
    source: str = Field(default="contact", pattern="^(contact|portfolio|b2b)$")
    consent: bool = True


@router.post("/leads")
def create_lead(body: LeadIn, db: Session = Depends(get_db)):
    lead = Lead(
        full_name=body.full_name.strip(),
        email=body.email.strip().lower(),
        phone=body.phone.strip(),
        message=body.message.strip(),
        source=body.source,
        consent=body.consent,
    )
    db.add(lead)
    db.commit()
    return {"ok": True, "lead": lead_out(lead), "message": "وصلتنا بياناتك! هنتواصل معاك قريباً."}
