from typing import List

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.core.dependencies import get_db, get_current_user
from app.models.access_control import User
from app.models.party import Organization
from app.schemas.party import OrganizationCreate, OrganizationResponse, OrganizationUpdate

router = APIRouter()


@router.get("", response_model=List[OrganizationResponse])
def list_organizations(
    skip: int = 0,
    limit: int = 200,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    return (
        db.query(Organization)
        .order_by(Organization.id.desc())
        .offset(skip)
        .limit(limit)
        .all()
    )


@router.post("", response_model=OrganizationResponse, status_code=status.HTTP_201_CREATED)
def create_organization(
    org_in: OrganizationCreate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    org = Organization(
        name=org_in.name.strip(),
        address=org_in.address.strip() if org_in.address else None,
        contact_person_name=org_in.contact_person_name.strip() if org_in.contact_person_name else None,
        contact_number=org_in.contact_number.strip() if org_in.contact_number else None,
        email=str(org_in.email).strip() if org_in.email else None,
        status=True,
    )
    db.add(org)
    db.commit()
    db.refresh(org)
    return org


@router.get("/{org_id}", response_model=OrganizationResponse)
def get_organization(
    org_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    org = db.query(Organization).filter(Organization.id == org_id).first()
    if not org:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Organization not found")
    return org


@router.put("/{org_id}", response_model=OrganizationResponse)
def update_organization(
    org_id: int,
    org_in: OrganizationUpdate,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    org = db.query(Organization).filter(Organization.id == org_id).first()
    if not org:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Organization not found")

    data = org_in.model_dump(exclude_unset=True)
    for field, val in data.items():
        if isinstance(val, str):
            val = val.strip() or None
        if field == "name" and not val:
            continue
        setattr(org, field, val)

    db.commit()
    db.refresh(org)
    return org


@router.patch("/{org_id}/toggle-status", response_model=OrganizationResponse)
def toggle_organization_status(
    org_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    org = db.query(Organization).filter(Organization.id == org_id).first()
    if not org:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Organization not found")
    org.status = not bool(org.status)
    db.commit()
    db.refresh(org)
    return org
