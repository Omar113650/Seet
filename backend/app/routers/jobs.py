from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from ..db import get_db
from ..deps import current_user
from ..jobs import execute_job_now, is_serverless
from ..models import Job, User
from ..serializers import job_out

router = APIRouter(prefix="/api/jobs", tags=["jobs"])


@router.get("/{job_id}")
def read_job(job_id: str, user: User = Depends(current_user), db: Session = Depends(get_db)):
    job = db.get(Job, job_id)
    if not job or job.company_id != user.company_id:
        raise HTTPException(404, "المهمة مش موجودة")
    if job.status == "queued" and is_serverless():
        job = execute_job_now(db, job)
    return job_out(job)
