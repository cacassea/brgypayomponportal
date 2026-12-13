
"use strict";

document.addEventListener("DOMContentLoaded", async function () {

    const currentPage = window.location.pathname
        .split("/")
        .pop()
        .toLowerCase();

    const isAdminPage = currentPage === "admin.html";
    const isResidentPage = currentPage === "dashboard.html";

    // Only check pages that require login.
    if (!isAdminPage && !isResidentPage) return;

    try {
        const response = await fetch("check-session.php", {
            method: "GET",
            credentials: "same-origin",
            cache: "no-store"
        });

        if (!response.ok) {
            window.location.replace("login.html");
            return;
        }

        const result = await response.json();

        if (!result.success || !result.user) {
            window.location.replace("login.html");
            return;
        }

        const role = String(result.user.role).toLowerCase();

        if (isAdminPage && !["admin", "staff"].includes(role)) {
            window.location.replace("dashboard.html");
            return;
        }

        if (isResidentPage && ["admin", "staff"].includes(role)) {
            window.location.replace("admin.html");
            return;
        }

        // Store account details for display only.
        localStorage.setItem(
            "payompon_current_user",
            JSON.stringify(result.user)
        );

        // Make account information available to dashboard scripts.
        window.payomponUser = result.user;

    } catch (error) {
        console.error("Session verification failed:", error);
        alert("Unable to verify your session. Please try again.");
        window.location.replace("login.html");
    }

});
