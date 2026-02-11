from sqlalchemy import Column, String, Float, DateTime, Enum as SQLEnum
from sqlalchemy.ext.declarative import declarative_base
from datetime import datetime
import enum

Base = declarative_base()

class ClaimStatus(enum.Enum):
    DRAFT = "draft"
    READY = "ready"
    SUBMITTED = "submitted"
    APPROVED = "approved"
    DENIED = "denied"

class Claim(Base):
    __tablename__ = "claims"
    
    id = Column(String, primary_key=True)
    patient_name = Column(String, nullable=False)
    member_id = Column(String, nullable=False)
    cpt_code = Column(String)
    icd_code = Column(String)
    status = Column(SQLEnum(ClaimStatus), default=ClaimStatus.DRAFT)
    denial_risk_score = Column(String)  # LOW, MEDIUM, HIGH
    created_at = Column(DateTime, default=datetime.utcnow)
