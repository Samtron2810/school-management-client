export const APP_NAME = "Primadonna Pristine School";

export const USER_ROLES = {
  ADMIN: "admin",
  TEACHER: "teacher",
  STUDENT: "student",
  PARENT: "parent",
};

export const TOKEN_KEY = "primadonna_token";
export const USER_KEY = "primadonna_user";
export const CSRF_KEY = "primadonna_csrf";

export const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api/v1";

export const STATUS = {
  ACTIVE: "active",
  INACTIVE: "inactive",
  PENDING: "pending",
  ARCHIVED: "archived",
};
