
"use strict";

/* =========================================
   PAYOMPON PORTAL - ADMIN DASHBOARD
   PHP + MySQL API VERSION
========================================= */

const API_URL = "admin-api.php";

let adminUser = null;
let csrfToken = "";

let requestsData = [];
let residentsData = [];
let announcementsData = [];
let pagesData = {};

/* =========================================
   HTML SAFETY
========================================= */

function safe(value) {
    return String(value ?? "").replace(/[&<>"']/g, function (character) {
        return {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        }[character];
    });
}

/* =========================================
   DATE FORMAT
========================================= */

function dateText(value) {
    const date = new Date(value);

    if (Number.isNaN(date.getTime())) {
        return "—";
    }

    return date.toLocaleDateString("en-PH", {
        year: "numeric",
        month: "short",
        day: "numeric"
    });
}

/* =========================================
   API CONNECTION
========================================= */

async function apiGet() {
    const response = await fetch(API_URL, {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store"
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to load dashboard data.");
    }

    csrfToken = result.data.csrf_token || "";

    requestsData = result.data.requests || [];
    residentsData = result.data.residents || [];
    announcementsData = result.data.announcements || [];
    pagesData = result.data.pages || {};

    return result.data;
}

async function apiPost(payload) {
    if (!csrfToken) {
        throw new Error("Security token missing. Please refresh the page.");
    }

    const response = await fetch(API_URL, {
        method: "POST",
        credentials: "same-origin",
        headers: {
            "Content-Type": "application/json",
            "X-CSRF-Token": csrfToken
        },
        body: JSON.stringify(payload)
    });

    const result = await response.json();

    if (!response.ok || !result.success) {
        throw new Error(result.message || "The requested action failed.");
    }

    return result;
}

/* =========================================
   REQUEST STATUS
========================================= */

function statusClass(status) {
    const allowed = [
        "Pending",
        "Approved",
        "Completed",
        "Rejected"
    ];

    const found = allowed.find(function (item) {
        return item.toLowerCase() ===
            String(status || "Pending").toLowerCase();
    }) || "Pending";

    return `
        <span class="status status-${found.toLowerCase()}">
            ${found}
        </span>
    `;
}

/* =========================================
   NAVIGATION
========================================= */

function showView(name) {
    document.querySelectorAll(".view").forEach(function (view) {
        view.classList.toggle(
            "active",
            view.id === name + "View"
        );
    });

    document.querySelectorAll(".nav-item").forEach(function (button) {
        button.classList.toggle(
            "active",
            button.dataset.view === name
        );
    });

    const title = document.getElementById("pageTitle");

    const active = document.querySelector(
        `.nav-item[data-view="${name}"]`
    );

    if (title) {
        title.textContent = active
            ? active.textContent.trim()
            : "Overview";
    }

    if (name === "requests") renderRequests();
    if (name === "residents") renderResidents();
    if (name === "announcements") renderAnnouncements();
    if (name === "portalContent") loadPortalEditor();

    document.getElementById("sidebar")?.classList.remove("open");
    document.getElementById("mobileOverlay")?.classList.remove("show");
}

/* =========================================
   OVERVIEW
========================================= */

function renderOverview() {
    const pending = requestsData.filter(function (request) {
        return String(request.status).toLowerCase() === "pending";
    }).length;

    const approved = requestsData.filter(function (request) {
        return ["approved", "completed"].includes(
            String(request.status).toLowerCase()
        );
    }).length;

    document.getElementById("statTotal").textContent =
        requestsData.length;

    document.getElementById("statPending").textContent =
        pending;

    document.getElementById("statApproved").textContent =
        approved;

    document.getElementById("statResidents").textContent =
        residentsData.length;

    const body = document.getElementById("overviewRequests");

    const latest = [...requestsData]
        .sort(function (a, b) {
            return new Date(b.date) - new Date(a.date);
        })
        .slice(0, 6);

    if (latest.length === 0) {
        body.innerHTML = `
            <tr>
                <td colspan="5" class="empty">
                    No requests submitted yet.
                </td>
            </tr>
        `;
        return;
    }

    body.innerHTML = latest.map(function (request) {
        return `
            <tr>
                <td>${safe(request.requestCode || request.id)}</td>
                <td>${safe(request.name)}</td>
                <td>${safe(request.document)}</td>
                <td>${dateText(request.date)}</td>
                <td>${statusClass(request.status)}</td>
            </tr>
        `;
    }).join("");
}

/* =========================================
   RESIDENT REQUESTS
========================================= */

function renderRequests() {
    const query = document
        .getElementById("requestSearch")
        .value.trim().toLowerCase();

    const filter = document.getElementById("requestFilter").value;

    const rows = requestsData
        .filter(function (request) {
            const searchableText = [
                request.requestCode,
                request.id,
                request.name,
                request.email,
                request.document,
                request.purpose,
                request.notes
            ].join(" ").toLowerCase();

            const matchesSearch = searchableText.includes(query);

            const matchesFilter =
                filter === "All" ||
                String(request.status).toLowerCase() ===
                filter.toLowerCase();

            return matchesSearch && matchesFilter;
        })
        .sort(function (a, b) {
            return new Date(b.date) - new Date(a.date);
        });

    const body = document.getElementById("requestsTable");

    if (rows.length === 0) {
        body.innerHTML = `
            <tr>
                <td colspan="7" class="empty">
                    No matching requests found.
                </td>
            </tr>
        `;
        return;
    }

    body.innerHTML = rows.map(function (request) {
        const currentStatus = request.status || "Pending";

        return `
            <tr>
                <td>${safe(request.requestCode || request.id)}</td>

                <td>
                    <strong>${safe(request.name)}</strong><br>
                    <span class="muted">${safe(request.email)}</span>
                </td>

                <td>${safe(request.document)}</td>

                <td>
                    ${safe(request.purpose)}
                    ${request.notes
                        ? `<br><span class="muted">${safe(request.notes)}</span>`
                        : ""}
                </td>

                <td>${dateText(request.date)}</td>

                <td>${statusClass(currentStatus)}</td>

                <td>
                    <select
                        class="status-select"
                        data-request-id="${safe(request.id)}"
                        aria-label="Update status"
                    >
                        ${["Pending", "Approved", "Completed", "Rejected"]
                            .map(function (status) {
                                return `
                                    <option
                                        value="${status}"
                                        ${currentStatus.toLowerCase() === status.toLowerCase()
                                            ? "selected"
                                            : ""}
                                    >
                                        ${status}
                                    </option>
                                `;
                            }).join("")}
                    </select>
                </td>
            </tr>
        `;
    }).join("");
}

/* =========================================
   RESIDENT ACCOUNTS
========================================= */

function renderResidents() {
    const query = document
        .getElementById("residentSearch")
        .value.trim().toLowerCase();

    const users = residentsData.filter(function (user) {
        const searchableText =
            `${user.name || ""} ${user.email || ""}`.toLowerCase();

        return searchableText.includes(query);
    });

    document.getElementById("residentCount").textContent =
        `${users.length} resident${users.length === 1 ? "" : "s"}`;

    const body = document.getElementById("residentsTable");

    if (users.length === 0) {
        body.innerHTML = `
            <tr>
                <td colspan="4" class="empty">
                    No resident accounts found.
                </td>
            </tr>
        `;
        return;
    }

    body.innerHTML = users.map(function (user) {
        return `
            <tr>
                <td><strong>${safe(user.name || "Resident")}</strong></td>
                <td>${safe(user.email)}</td>
                <td>Resident</td>
                <td>
                    <span class="status status-completed">
                        Registered
                    </span>
                </td>
            </tr>
        `;
    }).join("");
}

/* =========================================
   ANNOUNCEMENTS
========================================= */

function renderAnnouncements() {
    const items = [...announcementsData].sort(function (a, b) {
        return new Date(b.date) - new Date(a.date);
    });

    const container = document.getElementById("announcementItems");

    if (items.length === 0) {
        container.innerHTML = `
            <p class="empty">No announcements published yet.</p>
        `;
        return;
    }

    container.innerHTML = items.map(function (announcement) {
        return `
            <article class="announcement-item">

                <span class="tag">
                    ${safe(announcement.category)}
                </span>

                <h4>${safe(announcement.title)}</h4>

                <p>${safe(announcement.message)}</p>

                <div class="announcement-meta">
                    ${dateText(announcement.date)}
                    · Posted by ${safe(announcement.author || "Barangay Administrator")}
                </div>

                <button
                    type="button"
                    class="delete-button"
                    data-delete-announcement="${safe(announcement.id)}"
                >
                    Delete announcement
                </button>

            </article>
        `;
    }).join("");
}

/* =========================================
   PORTAL PAGE CONTENT EDITOR
========================================= */

const PORTAL_PAGE_DEFAULTS = {
    about: {
        title: "About Barangay Payompon",
        description: "Learn about our barangay and community."
    },
    charter: {
        title: "Citizen's Charter",
        description: "Service procedures, requirements, and guidelines."
    },
    contacts: {
        title: "Important Contacts",
        description: "Contact information for emergencies and public services."
    },
    programs: {
        title: "Programs & Activities",
        description: "Community programs, projects, and events."
    },
    mission: {
        title: "Mission & Vision",
        description: "Our guiding principles and community goals."
    },
    ordinances: {
        title: "Barangay Ordinances & Resolutions",
        description: "Official local legislative records."
    },
    officials: {
        title: "Elected Barangay Officials",
        description: "Meet the leadership of Barangay Payompon."
    }
};

function loadPortalEditor() {
    const page = document.getElementById("portalPageSelect").value;
    const saved = pagesData[page] || {};
    const defaults = PORTAL_PAGE_DEFAULTS[page];

    document.getElementById("portalPageTitle").value =
        saved.title || defaults.title;

    document.getElementById("portalPageDescription").value =
        saved.description || defaults.description;

    document.getElementById("portalPageBody").value =
        saved.body || "";

    document.getElementById("portalContentMessage").textContent =
        saved.body
            ? "Saved content loaded from the database."
            : "No custom content saved yet. Saving will replace the sample content on the resident page.";
}

async function savePortalPage(event) {
    event.preventDefault();

    const page = document.getElementById("portalPageSelect").value;
    const title = document.getElementById("portalPageTitle").value.trim();
    const description = document.getElementById("portalPageDescription").value.trim();
    const body = document.getElementById("portalPageBody").value.trim();

    if (!title || !body) {
        alert("Please enter a page title and page information.");
        return;
    }

    const message = document.getElementById("portalContentMessage");
    message.textContent = "Saving changes...";

    try {
        await apiPost({
            action: "save_portal_page",
            page_key: page,
            title: title,
            description: description,
            body: body
        });

        pagesData[page] = {
            title: title,
            description: description,
            body: body,
            updatedAt: new Date().toISOString()
        };

        message.textContent =
            "Changes saved successfully to the database.";

        alert("Portal page saved successfully.");

    } catch (error) {
        console.error(error);
        message.textContent = error.message;
        alert(error.message);
    }
}

async function resetPortalPage() {
    const page = document.getElementById("portalPageSelect").value;

    if (!confirm("Restore the original sample content for this tab?")) {
        return;
    }

    try {
        await apiPost({
            action: "reset_portal_page",
            page_key: page
        });

        delete pagesData[page];

        loadPortalEditor();

        alert("Portal page reset successfully.");

    } catch (error) {
        console.error(error);
        alert(error.message);
    }
}

/* =========================================
   UPDATE REQUEST STATUS
========================================= */

async function updateRequestStatus(select) {
    const requestId = select.dataset.requestId;
    const newStatus = select.value;

    select.disabled = true;

    try {
        await apiPost({
            action: "update_request_status",
            request_id: Number(requestId),
            status: newStatus
        });

        const request = requestsData.find(function (item) {
            return String(item.id) === String(requestId);
        });

        if (request) {
            request.status = newStatus;
        }

        renderRequests();
        renderOverview();

        alert("Request status updated successfully.");

    } catch (error) {
        console.error(error);
        alert(error.message);

        await refreshDashboardData();

    } finally {
        select.disabled = false;
    }
}

/* =========================================
   PUBLISH ANNOUNCEMENT
========================================= */

async function publishAnnouncement(event) {
    event.preventDefault();

    const title = document
        .getElementById("announcementTitle")
        .value.trim();

    const category = document
        .getElementById("announcementCategory")
        .value;

    const message = document
        .getElementById("announcementMessage")
        .value.trim();

    if (!title || !category || !message) {
        alert("Please complete the announcement details.");
        return;
    }

    const submitButton = event.submitter;

    if (submitButton) submitButton.disabled = true;

    try {
        await apiPost({
            action: "create_announcement",
            title: title,
            category: category,
            message: message
        });

        await refreshDashboardData();

        event.target.reset();

        renderAnnouncements();

        alert("Announcement published successfully.");

    } catch (error) {
        console.error(error);
        alert(error.message);

    } finally {
        if (submitButton) submitButton.disabled = false;
    }
}

/* =========================================
   DELETE ANNOUNCEMENT
========================================= */

async function deleteAnnouncement(id) {
    if (!confirm("Delete this announcement?")) {
        return;
    }

    try {
        await apiPost({
            action: "delete_announcement",
            announcement_id: Number(id)
        });

        announcementsData = announcementsData.filter(function (item) {
            return String(item.id) !== String(id);
        });

        renderAnnouncements();

        alert("Announcement deleted successfully.");

    } catch (error) {
        console.error(error);
        alert(error.message);
    }
}

/* =========================================
   REFRESH DASHBOARD DATA
========================================= */

async function refreshDashboardData() {
    await apiGet();

    renderOverview();
    renderRequests();
    renderResidents();
    renderAnnouncements();
}

/* =========================================
   LOGOUT
========================================= */

async function logout() {
    if (!confirm("Are you sure you want to log out?")) {
        return;
    }

    try {
        const response = await fetch("logout.php", {
            method: "POST",
            credentials: "same-origin"
        });

        if (!response.ok) {
            throw new Error("Could not log out.");
        }

        localStorage.removeItem("payompon_current_user");

        window.location.replace("login.html");

    } catch (error) {
        console.error(error);
        alert("Unable to log out. Please try again.");
    }
}

/* =========================================
   INITIALIZATION
========================================= */

document.addEventListener("DOMContentLoaded", async function () {

    try {
        // Verify the PHP session first.
        const sessionResponse = await fetch("check-session.php", {
            method: "GET",
            credentials: "same-origin",
            cache: "no-store"
        });

        if (!sessionResponse.ok) {
            window.location.replace("login.html");
            return;
        }

        const sessionResult = await sessionResponse.json();

        if (!sessionResult.success || !sessionResult.user) {
            window.location.replace("login.html");
            return;
        }

        adminUser = sessionResult.user;

        if (!["admin", "staff"].includes(
            String(adminUser.role).toLowerCase()
        )) {
            alert("This page is for authorized barangay staff only.");
            window.location.replace("dashboard.html");
            return;
        }

        // Load administrator data from MySQL.
        await apiGet();

        const name = adminUser.name || "Administrator";

        document.getElementById("sideAdminName").textContent = name;
        document.getElementById("topAdminName").textContent = name;
        document.getElementById("welcomeAdmin").textContent = name;
        document.getElementById("sideAdminEmail").textContent =
            adminUser.email || "";

        document.getElementById("currentYear").textContent =
            new Date().getFullYear();

        // Navigation buttons.
        document.querySelectorAll(".nav-item").forEach(function (button) {
            button.addEventListener("click", function () {
                showView(button.dataset.view);
            });
        });

        // Quick links.
        document.querySelectorAll("[data-open]").forEach(function (button) {
            button.addEventListener("click", function () {
                showView(button.dataset.open);
            });
        });

        // Logout.
        document.getElementById("logoutBtn")
            .addEventListener("click", logout);

        // Search and filter.
        document.getElementById("requestSearch")
            .addEventListener("input", renderRequests);

        document.getElementById("requestFilter")
            .addEventListener("change", renderRequests);

        document.getElementById("residentSearch")
            .addEventListener("input", renderResidents);

        // Mobile sidebar.
        document.getElementById("menuToggle")
            .addEventListener("click", function () {
                document.getElementById("sidebar").classList.add("open");
                document.getElementById("mobileOverlay").classList.add("show");
            });

        document.getElementById("mobileOverlay")
            .addEventListener("click", function () {
                document.getElementById("sidebar").classList.remove("open");
                document.getElementById("mobileOverlay").classList.remove("show");
            });

        // Update request status.
        document.getElementById("requestsTable")
            .addEventListener("change", function (event) {
                const select = event.target.closest("[data-request-id]");

                if (select) {
                    updateRequestStatus(select);
                }
            });

        // Portal content editor.
        document.getElementById("portalPageSelect")
            .addEventListener("change", loadPortalEditor);

        document.getElementById("portalContentForm")
            .addEventListener("submit", savePortalPage);

        document.getElementById("resetPortalPage")
            .addEventListener("click", resetPortalPage);

        // Publish announcement.
        document.getElementById("announcementForm")
            .addEventListener("submit", publishAnnouncement);

        // Delete announcement.
        document.getElementById("announcementItems")
            .addEventListener("click", function (event) {
                const button = event.target.closest(
                    "[data-delete-announcement]"
                );

                if (button) {
                    deleteAnnouncement(
                        button.dataset.deleteAnnouncement
                    );
                }
            });

        // Initial dashboard display.
        renderOverview();
        showView("overview");

    } catch (error) {
        console.error("Admin dashboard initialization failed:", error);

        alert(
            "Unable to load the administrator dashboard: " +
            error.message
        );
    }

});
