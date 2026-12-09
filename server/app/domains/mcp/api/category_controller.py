# SPDX-License-Identifier: Apache-2.0
# Copyright 2025-2026 NorthGTM contributors

from fastapi import APIRouter, Depends
from sqlmodel import Session, col, select

from app.core.database import session
from app.model.mcp.category import Category, CategoryOut

router = APIRouter(prefix="/mcp", tags=["Mcp Category"])


@router.get("/categories", name="category list", response_model=list[CategoryOut])
def gets(db_session: Session = Depends(session)):
    stmt = select(Category).where(Category.no_delete()).order_by(col(Category.priority).asc())
    return db_session.exec(stmt)
