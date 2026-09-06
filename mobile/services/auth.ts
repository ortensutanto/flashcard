const api_url = process.env.EXPO_PUBLIC_API_URL || "http://localhost:4000";

export interface UserDTO {
    id: string;
    email: string;
    displayName: string;
}

export interface AuthResponse {
    success: boolean;
    token: string;
    user: UserDTO;
}

export async function registerApi(displayName: string, email: string, password: string): Promise<AuthResponse> {
    const res = await fetch(`${api_url}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ displayName, email, password })
    });

    const data = await res.json();
    if (!res.ok) {
        throw new Error(data.error || "Failed to register account.");
    }
    return data;
}

export async function loginApi(email: string, password: string): Promise<AuthResponse> {
    const res = await fetch(`${api_url}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password })
    });

    const data = await res.json();
    if (!res.ok) {
        throw new Error(data.error || "Failed to log in.");
    }
    return data;
}

export async function fetchMeApi(token: string): Promise<UserDTO> {
    const res = await fetch(`${api_url}/api/auth/me`, {
        headers: { Authorization: `Bearer ${token}` }
    });

    const data = await res.json();
    if (!res.ok) {
        throw new Error(data.error || "Failed to fetch user profile.");
    }
    return data.user;
}

export async function changePasswordApi(
    token: string,
    currentPassword: string,
    newPassword: string
): Promise<{ success: boolean; message: string }> {
    const res = await fetch(`${api_url}/api/auth/change-password`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ currentPassword, newPassword })
    });

    const data = await res.json();
    if (!res.ok) {
        throw new Error(data.error || "Failed to update password.");
    }
    return data;
}

export async function updateProfileApi(
    token: string,
    displayName: string,
    email: string
): Promise<UserDTO> {
    const res = await fetch(`${api_url}/api/auth/profile`, {
        method: "PUT",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ displayName, email })
    });

    const data = await res.json();
    if (!res.ok) {
        throw new Error(data.error || "Failed to update profile.");
    }
    return data.user;
}
