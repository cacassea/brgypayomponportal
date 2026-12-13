
"use strict";

/* =========================================
   BARANGAY PAYOMPON PORTAL
   RESIDENT + ADMIN LOGIN AND REGISTRATION
========================================= */

const USERS_KEY = "payompon_users";
const CURRENT_USER_KEY = "payompon_current_user";
const REMEMBERED_EMAIL_KEY = "payompon_remembered_email";


/* =========================================
   STORAGE HELPERS
========================================= */

function getUsers() {
    try {
        return JSON.parse(localStorage.getItem(USERS_KEY)) || [];
    } catch (error) {
        console.error("Unable to load users:", error);
        return [];
    }
}

function saveUsers(users) {
    localStorage.setItem(USERS_KEY, JSON.stringify(users));
}

function saveCurrentUser(user) {
    const currentUser = {
        name: user.name,
        email: user.email,
        role: user.role
    };

    localStorage.setItem(
        CURRENT_USER_KEY,
        JSON.stringify(currentUser)
    );
}

function getCurrentUser() {
    try {
        return JSON.parse(localStorage.getItem(CURRENT_USER_KEY));
    } catch (error) {
        return null;
    }
}

/* =========================================
   LOGIN FUNCTION
========================================= */

function initializeRegistration() {
    const form = document.getElementById("registerForm");

    if (!form) return;

    form.addEventListener("submit", async function (event) {
        event.preventDefault();

        const nameInput = document.getElementById("name");
        const emailInput = document.getElementById("registerEmail");
        const passwordInput = document.getElementById("registerPassword");
        const confirmPasswordInput = document.getElementById("confirmPassword");

        const name = nameInput.value.trim();
        const email = emailInput.value.trim().toLowerCase();
        const password = passwordInput.value;
        const confirmPassword = confirmPasswordInput.value;

        // Check required fields.
        if (!name || !email || !password || !confirmPassword) {
            alert("Please complete all required fields.");
            return;
        }

        // Validate Gmail address.
        if (!email.endsWith("@gmail.com")) {
            alert("Please use a Gmail address ending in @gmail.com.");
            emailInput.focus();
            return;
        }

        // Validate password length.
        if (password.length < 8) {
            alert("Password must contain at least 8 characters.");
            passwordInput.focus();
            return;
        }

        // Confirm password.
        if (password !== confirmPassword) {
            alert("Your passwords do not match.");
            confirmPasswordInput.focus();
            return;
        }

        try {
            // Send registration details to PHP.
            const response = await fetch("register.php", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    name: name,
                    email: email,
                    password: password
                })
            });

            const result = await response.json();

            if (!response.ok || !result.success) {
                alert(result.message || "Registration failed.");
                return;
            }

            // Clear the registration form.
            form.reset();

            alert(result.message);

            // Redirect to login.
            window.location.href = "login.html";

        } catch (error) {
            console.error("Registration error:", error);

            alert(
                "Unable to connect to the server. " +
                "Please check your XAMPP connection and try again."
            );
        }
    });
}

/* =========================================
   LOGIN FUNCTION
========================================= */


function initializeLogin() {
    const form = document.getElementById("loginForm");

    if (!form) return;

    form.addEventListener("submit", async function (event) {
        event.preventDefault();

        const emailInput = document.getElementById("email");
        const passwordInput = document.getElementById("password");
        const rememberInput = document.getElementById("remember");

        const email = emailInput.value.trim().toLowerCase();
        const password = passwordInput.value;

        if (!email || !password) {
            alert("Please enter your email and password.");
            return;
        }

        try {
            const response = await fetch("login.php", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                credentials: "same-origin",
                body: JSON.stringify({
                    email: email,
                    password: password
                })
            });

            const result = await response.json();

            if (!response.ok || !result.success) {
                alert(result.message || "Login failed.");
                return;
            }

            // Save the account information for display only.
            // PHP session remains the authentication authority.
            localStorage.setItem(
                CURRENT_USER_KEY,
                JSON.stringify(result.user)
            );

            if (rememberInput && rememberInput.checked) {
                localStorage.setItem(REMEMBERED_EMAIL_KEY, email);
            } else {
                localStorage.removeItem(REMEMBERED_EMAIL_KEY);
            }

            alert(result.message);

            const role = String(result.user.role || "").toLowerCase();

            if (role === "admin" || role === "staff") {
                window.location.href = "admin.html";
            } else {
                window.location.href = "dashboard.html";
            }

        } catch (error) {
            console.error("Login error:", error);
            alert("Unable to connect to the server. Please try again.");
        }
    });
}

/* =========================================
   DASHBOARD ACCESS PROTECTION
========================================= */

function protectDashboard() {
    const currentPage = window.location.pathname
        .split("/")
        .pop()
        .toLowerCase();

    const user = getCurrentUser();

    if (currentPage === "admin.html") {
        if (!user || !["admin", "staff"].includes(String(user.role || "").toLowerCase())) {
            window.location.href = "login.html";
            return;
        }
    }

    if (currentPage === "dashboard.html") {
        if (!user) {
            window.location.href = "login.html";
            return;
        }

        if (["admin", "staff"].includes(String(user.role || "").toLowerCase())) {
            window.location.href = "admin.html";
        }
    }
}

/* =========================================
   LOGOUT FUNCTION
========================================= */

function initializeLogout() {
    const logoutButtons = document.querySelectorAll(
        "#logoutBtn, .logout-btn, [data-logout]"
    );

    logoutButtons.forEach(button => {
        button.addEventListener("click", function (event) {
            event.preventDefault();

            localStorage.removeItem(CURRENT_USER_KEY);

            window.location.href = "login.html";
        });
    });
}

/* =========================================
   FORGOT PASSWORD
========================================= */

function initializeForgotPassword() {
    const forgotPassword = document.getElementById("forgotPassword");

    if (!forgotPassword) return;

    forgotPassword.addEventListener("click", function (event) {
        event.preventDefault();

        alert(
            "Please contact the Barangay Office to request assistance with your password."
        );
    });
}

/* =========================================
   INITIALIZE APPLICATION
========================================= */

document.addEventListener("DOMContentLoaded", function () {
    initializeLogin();
    initializeRegistration();
    initializeLogout();
    initializeForgotPassword();

    protectDashboard();
});
