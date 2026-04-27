"""
用户资料 API 路由
"""
from typing import Optional
from fastapi import APIRouter, HTTPException

from ..database import get_db_cursor
from ..models.schemas import BaseModel

router = APIRouter(prefix="/api/user", tags=["user"])


class UserProfileUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[str] = None
    role: Optional[str] = None
    avatar: Optional[str] = None


@router.get("/profile")
async def get_profile():
    """
    获取用户资料（返回第一条记录，默认用户）
    """
    with get_db_cursor() as cursor:
        cursor.execute("SELECT * FROM users LIMIT 1")
        row = cursor.fetchone()

        if not row:
            # 创建默认用户
            cursor.execute(
                "INSERT INTO users (name, email, role) VALUES (?, ?, ?)",
                ("张研究员", "zhang@lab.edu.cn", "研究员")
            )
            cursor.execute("SELECT * FROM users LIMIT 1")
            row = cursor.fetchone()

        return {
            "id": row["id"],
            "name": row["name"],
            "email": row["email"],
            "role": row["role"],
            "avatar": row["avatar"]
        }


@router.put("/profile")
async def update_profile(data: UserProfileUpdate):
    """
    更新用户资料
    """
    updates = []
    params = []

    if data.name is not None:
        updates.append("name = ?")
        params.append(data.name)
    if data.email is not None:
        updates.append("email = ?")
        params.append(data.email)
    if data.role is not None:
        updates.append("role = ?")
        params.append(data.role)
    if data.avatar is not None:
        updates.append("avatar = ?")
        params.append(data.avatar)

    if not updates:
        raise HTTPException(status_code=400, detail="No fields to update")

    with get_db_cursor() as cursor:
        cursor.execute("SELECT id FROM users LIMIT 1")
        row = cursor.fetchone()

        if not row:
            cursor.execute(
                "INSERT INTO users (name, email, role, avatar) VALUES (?, ?, ?, ?)",
                (data.name or "用户", data.email or "", data.role or "", data.avatar or "")
            )
            user_id = cursor.lastrowid
        else:
            user_id = row["id"]
            sql = f"UPDATE users SET {', '.join(updates)} WHERE id = ?"
            params.append(user_id)
            cursor.execute(sql, params)

    return {"message": "Profile updated", "id": user_id}
