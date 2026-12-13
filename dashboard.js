"use strict";

const PORTAL_KEYS = {
    currentUser: "payompon_current_user"
};

// Data retrieved from MySQL.
let portalRequests = [];
let portalCsrfToken = "";
let portalAnnouncements = [];
let portalPageContent = {};

// Escape HTML to prevent unsafe content from being rendered.
function portalSafe(value) {
    return String(value ?? "").replace(/[&<>"']/g, character => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[character]);
}

function portalDate(value) {
    const date = new Date(value);

    return Number.isNaN(date.getTime())
        ? "—"
        : date.toLocaleDateString("en-PH", {
            year: "numeric",
            month: "short",
            day: "numeric"
        });
}

function portalStatus(status) {
    const allowed = ["Pending", "Approved", "Completed", "Rejected"];

    const found = allowed.find(item =>
        item.toLowerCase() === String(status || "Pending").toLowerCase()
    ) || "Pending";

    return `<span class="status status-${found.toLowerCase()}">${found}</span>`;
}

// LOAD RESIDENT REQUESTS FROM MYSQL
async function portalLoadRequests() {
    try {
        const response = await fetch("request-api.php", {
            method: "GET",
            credentials: "same-origin",
            cache: "no-store"
        });

        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error(result.message || "Unable to retrieve requests.");
        }

        portalRequests = Array.isArray(result.data?.requests)
            ? result.data.requests
            : [];

        portalCsrfToken = result.data?.csrf_token || "";

        portalRenderRequests();
        portalRenderStats();

    } catch (error) {
        console.error("Request loading error:", error);

        const recentBody = document.getElementById("recentRequests");
        const allBody = document.getElementById("allRequests");

        if (recentBody) {
            recentBody.innerHTML =
                '<tr><td colspan="4" class="empty-state">Unable to load requests. Please refresh the page.</td></tr>';
        }

        if (allBody) {
            allBody.innerHTML =
                '<tr><td colspan="5" class="empty-state">Unable to load requests. Please refresh the page.</td></tr>';
        }
    }
}

// LOAD ANNOUNCEMENTS AND BARANGAY PAGES FROM MYSQL
async function portalLoadContent() {
    try {
        const response = await fetch("portal-content-api.php", {
            method: "GET",
            credentials: "same-origin",
            cache: "no-store"
        });

        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error(
                result.message || "Unable to retrieve portal content."
            );
        }

        portalAnnouncements = Array.isArray(result.data?.announcements)
            ? result.data.announcements
            : [];

        portalPageContent =
            result.data?.pages && typeof result.data.pages === "object"
                ? result.data.pages
                : {};

        portalRenderAnnouncements();
        portalRenderEditablePages();

    } catch (error) {
        console.error("Portal content loading error:", error);

        const container = document.getElementById("announcementList");

        if (container) {
            container.innerHTML = `
                <article class="announcement-card">
                    <h3>Unable to load announcements</h3>
                    <p>Please refresh the page or try again later.</p>
                </article>
            `;
        }
    }
}

// SHOW DASHBOARD PAGE
function portalShowPage(page) {
    const sections = document.querySelectorAll(".page-section");
    const target = document.getElementById(`${page}Page`);

    if (!target) return;

    sections.forEach(section => {
        section.classList.toggle("hidden", section !== target);
    });

    document.querySelectorAll(".nav-link").forEach(link => {
        link.classList.toggle("active", link.dataset.page === page);
    });

    const activeLink = document.querySelector(
        `.nav-link[data-page="${page}"]`
    );

    const title = document.getElementById("pageTitle");

    if (title) {
        title.textContent = activeLink
            ? activeLink.textContent.trim()
            : page;
    }

    if (page === "home" || page === "requests") {
        portalRenderRequests();
    }

    if (page === "home") {
        portalRenderStats();
    }

    if (page === "news") {
        portalRenderAnnouncements();
    }

    document.getElementById("sidebar")?.classList.remove("open");
    document.getElementById("sidebarOverlay")?.classList.remove("visible");

    history.replaceState(null, "", `#${page}`);
}


// CONVERT SAFE MARKDOWN INLINE CONTENT TO HTML
function portalMarkdownInline(value) {
    let text = portalSafe(value).replace(/\\&/g, "&");

    // External Markdown images are disabled for security.
text = text.replace(
    /!\[([^\]]*)\]\((https?:\/\/[^)\s]+)\)/gi,
    (match, alt) => alt
);

    // External Markdown links are temporarily disabled for security.
text = text.replace(
    /\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/gi,
    (match, label) => label
);

    // Bold
    text = text.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");

    // Italic
    text = text.replace(/\*(.*?)\*/g, "<em>$1</em>");

    return text;
}

// CONVERT BASIC MARKDOWN TO FORMATTED HTML
function portalMarkdownToHtml(value) {
    const lines = String(value || "").replace(/\r/g, "").split("\n");

    let html = "";
    let paragraph = [];
    let listOpen = false;

    function closeParagraph() {
        if (paragraph.length) {
            html += `<p>${paragraph.map(portalMarkdownInline).join("<br>")}</p>`;
            paragraph = [];
        }
    }

    function closeList() {
        if (listOpen) {
            html += "</ul>";
            listOpen = false;
        }
    }

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const trimmed = line.trim();

        if (!trimmed) {
            closeParagraph();
            closeList();
            continue;
        }

        // Horizontal rule
        if (/^(-{3,}|\*{3,}|_{3,}|={3,})$/.test(trimmed)) {
            closeParagraph();
            closeList();
            html += "<hr>";
            continue;
        }

        // Markdown headings
        const heading = trimmed.match(/^(#{1,6})\s+(.+)$/);

        if (heading) {
            closeParagraph();
            closeList();

            const level = heading[1].length;
            html += `<h${level}>${portalMarkdownInline(heading[2])}</h${level}>`;
            continue;
        }

        // Bullet lists
        const bullet = trimmed.match(/^[-*+]\s+(.+)$/);

        if (bullet) {
            closeParagraph();

            if (!listOpen) {
                html += "<ul>";
                listOpen = true;
            }

            html += `<li>${portalMarkdownInline(bullet[1])}</li>`;
            continue;
        }

        // Blockquotes
        if (trimmed.startsWith("&gt; ")) {
            closeParagraph();
            closeList();
            html += `<blockquote>${portalMarkdownInline(trimmed.slice(5))}</blockquote>`;
            continue;
        }

        paragraph.push(trimmed);
    }

    closeParagraph();
    closeList();

    return html;
}

// DISPLAY ADMIN-PUBLISHED BARANGAY PAGE CONTENT
function portalRenderEditablePages() {
    Object.entries(portalPageContent).forEach(([page, data]) => {
        const section = document.getElementById(`${page}Page`);

        if (!section || !data) return;

        const intro = section.querySelector(".page-intro");

        if (intro) {
            const heading = intro.querySelector("h1");
            const description = intro.querySelector("p");

            if (heading && data.title) {
                heading.textContent = data.title;
            }

            if (description) {
                description.textContent = data.description || "";
            }
        }

        // Hide the original static page content.
        Array.from(section.children).forEach(child => {
            if (child !== intro) {
                child.hidden = true;
            }
        });

        let custom = section.querySelector(".admin-published-content");

        if (!custom) {
            custom = document.createElement("div");
            custom.className = "content-card admin-published-content";
            section.appendChild(custom);
        }

        // Render the administrator's Markdown content.
        custom.innerHTML = portalMarkdownToHtml(data.body || "");
        custom.hidden = false;
    });
}


// RESIDENT REQUESTS
function portalUserRequests() {
    return [...portalRequests].sort(
        (a, b) => new Date(b.date) - new Date(a.date)
    );
}

function portalRenderRequests() {
    const userRequests = portalUserRequests();

    const recentBody = document.getElementById("recentRequests");
    const allBody = document.getElementById("allRequests");

    const search = (
        document.getElementById("requestSearch")?.value || ""
    ).trim().toLowerCase();

    const filter =
        document.getElementById("statusFilter")?.value || "All";

    const filtered = userRequests.filter(request => {
        const matchesSearch = (
            `${request.id || ""} ${request.document || ""} ${request.purpose || ""}`
        ).toLowerCase().includes(search);

        const matchesStatus =
            filter === "All" ||
            String(request.status || "Pending").toLowerCase() ===
            filter.toLowerCase();

        return matchesSearch && matchesStatus;
    });

    const recentRow = request => `
        <tr>
            <td>${portalSafe(request.id)}</td>
            <td>${portalSafe(request.document)}</td>
            <td>${portalDate(request.date)}</td>
            <td>${portalStatus(request.status)}</td>
        </tr>
    `;

    const fullRow = request => `
        <tr>
            <td>${portalSafe(request.id)}</td>
            <td>${portalSafe(request.document)}</td>
            <td>${portalSafe(request.purpose)}</td>
            <td>${portalDate(request.date)}</td>
            <td>${portalStatus(request.status)}</td>
        </tr>
    `;

    if (recentBody) {
        recentBody.innerHTML = userRequests.length
            ? userRequests.slice(0, 5).map(recentRow).join("")
            : '<tr><td colspan="4" class="empty-state">No requests submitted yet.</td></tr>';
    }

    if (allBody) {
        allBody.innerHTML = filtered.length
            ? filtered.map(fullRow).join("")
            : '<tr><td colspan="5" class="empty-state">No matching requests found.</td></tr>';
    }
}

// DASHBOARD REQUEST STATISTICS
function portalRenderStats() {
    const requests = portalUserRequests();

    const set = (id, value) => {
        const element = document.getElementById(id);

        if (element) {
            element.textContent = value;
        }
    };

    set("totalRequests", requests.length);

    set(
        "pendingRequests",
        requests.filter(request =>
            String(request.status || "Pending").toLowerCase() === "pending"
        ).length
    );

    set(
        "approvedRequests",
        requests.filter(request =>
            String(request.status || "").toLowerCase() === "approved"
        ).length
    );

    set(
        "completedRequests",
        requests.filter(request =>
            String(request.status || "").toLowerCase() === "completed"
        ).length
    );
}

// DISPLAY ANNOUNCEMENTS FROM MYSQL
function portalRenderAnnouncements() {
    const container = document.getElementById("announcementList");

    if (!container) return;

    const items = [...portalAnnouncements].sort(
        (a, b) => new Date(b.date) - new Date(a.date)
    );

    if (!items.length) {
        container.innerHTML = `
            <article class="announcement-card">
                <h3>No new announcements</h3>
                <p>Please check again later for barangay updates.</p>
            </article>
        `;
        return;
    }

    container.innerHTML = items.map(item => `
        <article class="announcement-card">
            <span class="announcement-tag">
                ${portalSafe(item.category || "Announcement")}
            </span>

            <h3>${portalSafe(item.title)}</h3>

            <p>${portalSafe(item.message)}</p>

            <small>
                ${portalDate(item.date)} · Posted by
                ${portalSafe(item.author || "Barangay Administrator")}
            </small>
        </article>
    `).join("");
}

// SUBMIT RESIDENT REQUEST TO MYSQL
async function portalSubmitRequest(event) {
    event.preventDefault();

    const form = event.currentTarget;

    const documentType =
        document.getElementById("documentType").value;

    const purpose =
        document.getElementById("requestPurpose").value;

    const notes =
        document.getElementById("requestNotes").value.trim();

    const message =
        document.getElementById("requestMessage");

    const submitButton = form.querySelector(
        'button[type="submit"]'
    );

    if (!documentType || !purpose) {
        if (message) {
            message.textContent = "Please complete the required fields.";
            message.classList.remove("success");
        }
        return;
    }

    if (!portalCsrfToken) {
        if (message) {
            message.textContent =
                "Security token is missing. Please refresh the page.";
            message.classList.remove("success");
        }
        return;
    }

    if (submitButton) {
        submitButton.disabled = true;
        submitButton.textContent = "Submitting...";
    }

    if (message) {
        message.textContent = "";
        message.classList.remove("success");
    }

    try {
        const response = await fetch("request-api.php", {
            method: "POST",
            credentials: "same-origin",
            headers: {
                "Content-Type": "application/json",
                "X-CSRF-Token": portalCsrfToken
            },
            body: JSON.stringify({
                document: documentType,
                purpose: purpose,
                notes: notes
            })
        });

        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error(
                result.message || "Request submission failed."
            );
        }

        portalRequests.unshift(result.data);

        form.reset();

        if (message) {
            message.textContent = result.message;
            message.classList.add("success");
        }

        portalRenderRequests();
        portalRenderStats();
        portalShowPage("requests");

    } catch (error) {
        console.error("Request submission error:", error);

        if (message) {
            message.textContent = error.message ||
                "Unable to submit your request. Please try again.";

            message.classList.remove("success");
        }

    } finally {
        if (submitButton) {
            submitButton.disabled = false;
            submitButton.textContent = "Submit Request";
        }
    }
}

// INITIALIZE RESIDENT DASHBOARD
async function portalInitialize() {
    let user;

    try {
        user = JSON.parse(
            localStorage.getItem(PORTAL_KEYS.currentUser) || "null"
        );
    } catch (_) {
        user = null;
    }

    if (!user) {
        window.location.replace("login.html");
        return;
    }

    if (["admin", "staff"].includes(
        String(user.role || "").toLowerCase()
    )) {
        window.location.replace("admin.html");
        return;
    }

    const name = user.name || user.full_name || "Resident";

    [
        "headerName",
        "welcomeName",
        "profileName",
        "profileFullName"
    ].forEach(id => {
        const element = document.getElementById(id);

        if (element) {
            element.textContent = name;
        }
    });

    const email = document.getElementById("profileEmail");

    if (email) {
        email.textContent = user.email || "—";
    }

    const initials = name.trim()
        .split(/\s+/)
        .map(part => part[0])
        .join("")
        .slice(0, 2)
        .toUpperCase() || "R";

    ["userAvatar", "profileAvatar"].forEach(id => {
        const element = document.getElementById(id);

        if (element) {
            element.textContent = initials;
        }
    });

    const year = document.getElementById("currentYear");

    if (year) {
        year.textContent = new Date().getFullYear();
    }

    // Navigation
    document.querySelectorAll("[data-page]").forEach(link => {
        link.addEventListener("click", event => {
            event.preventDefault();
            portalShowPage(link.dataset.page);
        });
    });

    document.querySelectorAll("[data-go]").forEach(button => {
        button.addEventListener("click", () => {
            portalShowPage(button.dataset.go);
        });
    });

    // Mobile sidebar
    const menu = document.getElementById("menuToggle");
    const overlay = document.getElementById("sidebarOverlay");

    menu?.addEventListener("click", () => {
        document.getElementById("sidebar")?.classList.add("open");
        overlay?.classList.add("visible");
    });

    document.getElementById("sidebarClose")?.addEventListener("click", () => {
        document.getElementById("sidebar")?.classList.remove("open");
        overlay?.classList.remove("visible");
    });

    overlay?.addEventListener("click", () => {
        document.getElementById("sidebar")?.classList.remove("open");
        overlay.classList.remove("visible");
    });

    // Logout using PHP session
document.getElementById("logoutBtn")?.addEventListener("click", async () => {
    if (!confirm("Are you sure you want to log out?")) return;

    try {
        const response = await fetch("logout.php", {
            method: "POST",
            credentials: "same-origin"
        });

        const result = await response.json();

        if (!response.ok || !result.success) {
            throw new Error(result.message || "Logout failed.");
        }

        localStorage.removeItem(PORTAL_KEYS.currentUser);
        window.location.replace("login.html");

    } catch (error) {
        console.error("Logout error:", error);
        alert("Unable to log out. Please try again.");
    }
});

    // Request form
    document.getElementById("serviceRequestForm")
        ?.addEventListener("submit", portalSubmitRequest);

    // Request search and filter
    document.getElementById("requestSearch")
        ?.addEventListener("input", portalRenderRequests);

    document.getElementById("statusFilter")
        ?.addEventListener("change", portalRenderRequests);

    // Load all database information.
    await Promise.all([
        portalLoadRequests(),
        portalLoadContent()
    ]);

    // Open the selected dashboard page.
    const initialPage = location.hash.slice(1);

    portalShowPage(
        document.getElementById(`${initialPage}Page`)
            ? initialPage
            : "home"
    );
}

document.addEventListener("DOMContentLoaded", portalInitialize);
