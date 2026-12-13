
<?php

session_start();

header("Content-Type: application/json; charset=UTF-8");

ini_set("display_errors", "0");
error_reporting(E_ALL);

require_once "db.php";

// Send JSON response
function respond($success, $message, $data = [], $status = 200) {
    http_response_code($status);

    echo json_encode([
        "success" => $success,
        "message" => $message,
        "data" => $data
    ]);

    exit;
}

// Verify administrator or staff session
if (
    !isset($_SESSION["user_id"]) ||
    !isset($_SESSION["role"]) ||
    !in_array($_SESSION["role"], ["admin", "staff"], true)
) {
    respond(false, "Unauthorized access.", [], 403);
}

// Generate CSRF token for this session
if (empty($_SESSION["csrf_token"])) {
    $_SESSION["csrf_token"] = bin2hex(random_bytes(32));
}

try {

    // GET: Retrieve administrator dashboard data
    if ($_SERVER["REQUEST_METHOD"] === "GET") {

        // Document requests
        $requestQuery = $pdo->query("
            SELECT
                dr.id,
                dr.request_code,
                dr.document_type,
                dr.purpose,
                dr.notes,
                dr.status,
                dr.submitted_at,
                u.full_name,
                u.email
            FROM document_requests dr
            INNER JOIN users u ON dr.user_id = u.id
            ORDER BY dr.submitted_at DESC
        ");

        $requests = [];

        while ($row = $requestQuery->fetch()) {
            $requests[] = [
                "id" => (int) $row["id"],
                "requestCode" => $row["request_code"],
                "name" => $row["full_name"],
                "email" => $row["email"],
                "document" => $row["document_type"],
                "purpose" => $row["purpose"],
                "notes" => $row["notes"],
                "date" => $row["submitted_at"],
                "status" => $row["status"]
            ];
        }

        // Resident accounts
        $residentQuery = $pdo->query("
            SELECT id, full_name, email, role, created_at
            FROM users
            WHERE role = 'resident'
            ORDER BY created_at DESC
        ");

        $residents = [];

        while ($row = $residentQuery->fetch()) {
            $residents[] = [
                "id" => (int) $row["id"],
                "name" => $row["full_name"],
                "email" => $row["email"],
                "role" => $row["role"],
                "date" => $row["created_at"]
            ];
        }

        // Announcements
        $announcementQuery = $pdo->query("
            SELECT
                a.id,
                a.title,
                a.category,
                a.message,
                a.created_at,
                u.full_name AS author
            FROM announcements a
            LEFT JOIN users u ON a.author_id = u.id
            ORDER BY a.created_at DESC
        ");

        $announcements = [];

        while ($row = $announcementQuery->fetch()) {
            $announcements[] = [
                "id" => (int) $row["id"],
                "title" => $row["title"],
                "category" => $row["category"],
                "message" => $row["message"],
                "date" => $row["created_at"],
                "author" => $row["author"] ?? "Administrator"
            ];
        }

        // Portal page content
        $pageQuery = $pdo->query("
            SELECT page_key, title, content, updated_at
            FROM portal_pages
        ");

        $pages = [];

        while ($row = $pageQuery->fetch()) {

            $content = json_decode($row["content"] ?? "", true);

            if (!is_array($content)) {
                $content = [
                    "description" => "",
                    "body" => $row["content"] ?? ""
                ];
            }

            $pages[$row["page_key"]] = [
                "title" => $row["title"],
                "description" => $content["description"] ?? "",
                "body" => $content["body"] ?? "",
                "updatedAt" => $row["updated_at"]
            ];
        }

        respond(true, "Dashboard data retrieved successfully.", [
            "requests" => $requests,
            "residents" => $residents,
            "announcements" => $announcements,
            "pages" => $pages,
            "csrf_token" => $_SESSION["csrf_token"]
        ]);
    }

    // POST: Perform administrator actions
    if ($_SERVER["REQUEST_METHOD"] === "POST") {

        // Read JSON request
        $input = json_decode(file_get_contents("php://input"), true);

        if (!is_array($input)) {
            respond(false, "Invalid JSON request.", [], 400);
        }

        // Verify CSRF token
        $token = $_SERVER["HTTP_X_CSRF_TOKEN"] ?? "";

        if (
            !is_string($token) ||
            !hash_equals($_SESSION["csrf_token"], $token)
        ) {
            respond(false, "Invalid security token. Refresh the page and try again.", [], 403);
        }

        $action = $input["action"] ?? "";

        // Update document request status
        if ($action === "update_request_status") {

            $requestId = filter_var(
                $input["request_id"] ?? null,
                FILTER_VALIDATE_INT
            );

            $status = $input["status"] ?? "";

            $allowedStatuses = [
                "Pending",
                "Approved",
                "Completed",
                "Rejected"
            ];

            if (!$requestId || !in_array($status, $allowedStatuses, true)) {
                respond(false, "Invalid request ID or status.", [], 400);
            }

            $stmt = $pdo->prepare("
                UPDATE document_requests
                SET status = ?
                WHERE id = ?
            ");

            $stmt->execute([$status, $requestId]);

            if ($stmt->rowCount() === 0) {
                $check = $pdo->prepare("
                    SELECT id FROM document_requests WHERE id = ?
                ");
                $check->execute([$requestId]);

                if (!$check->fetch()) {
                    respond(false, "Document request not found.", [], 404);
                }
            }

            respond(true, "Request status updated successfully.");
        }

        // Create announcement
        if ($action === "create_announcement") {

            $title = trim($input["title"] ?? "");
            $category = trim($input["category"] ?? "");
            $message = trim($input["message"] ?? "");

            if (
                $title === "" ||
                $category === "" ||
                $message === "" ||
                mb_strlen($title) > 200 ||
                mb_strlen($category) > 100 ||
                mb_strlen($message) > 10000
            ) {
                respond(false, "Please provide valid announcement details.", [], 400);
            }

            $stmt = $pdo->prepare("
                INSERT INTO announcements
                    (title, category, message, author_id)
                VALUES
                    (?, ?, ?, ?)
            ");

            $stmt->execute([
                $title,
                $category,
                $message,
                $_SESSION["user_id"]
            ]);

            respond(true, "Announcement published successfully.", [
                "id" => (int) $pdo->lastInsertId()
            ]);
        }

        // Delete announcement
        if ($action === "delete_announcement") {

            $announcementId = filter_var(
                $input["announcement_id"] ?? null,
                FILTER_VALIDATE_INT
            );

            if (!$announcementId) {
                respond(false, "Invalid announcement ID.", [], 400);
            }

            $stmt = $pdo->prepare("
                DELETE FROM announcements WHERE id = ?
            ");

            $stmt->execute([$announcementId]);

            if ($stmt->rowCount() === 0) {
                respond(false, "Announcement not found.", [], 404);
            }

            respond(true, "Announcement deleted successfully.");
        }

        // Save portal page
        if ($action === "save_portal_page") {

            $pageKey = $input["page_key"] ?? "";
            $title = trim($input["title"] ?? "");
            $description = trim($input["description"] ?? "");
            $body = trim($input["body"] ?? "");

            $allowedPages = [
                "about",
                "charter",
                "contacts",
                "programs",
                "mission",
                "ordinances",
                "officials"
            ];

            if (
                !in_array($pageKey, $allowedPages, true) ||
                $title === "" ||
                mb_strlen($title) > 200 ||
                mb_strlen($description) > 200 ||
                mb_strlen($body) > 10000
            ) {
                respond(false, "Please provide valid portal page details.", [], 400);
            }

            $content = json_encode([
                "description" => $description,
                "body" => $body
            ], JSON_UNESCAPED_UNICODE);

            $stmt = $pdo->prepare("
                INSERT INTO portal_pages
                    (page_key, title, content, updated_by)
                VALUES
                    (?, ?, ?, ?)
                ON DUPLICATE KEY UPDATE
                    title = VALUES(title),
                    content = VALUES(content),
                    updated_by = VALUES(updated_by),
                    updated_at = CURRENT_TIMESTAMP
            ");

            $stmt->execute([
                $pageKey,
                $title,
                $content,
                $_SESSION["user_id"]
            ]);

            respond(true, "Portal page saved successfully.");
        }

        // Reset portal page
        if ($action === "reset_portal_page") {

            $pageKey = $input["page_key"] ?? "";

            $allowedPages = [
                "about",
                "charter",
                "contacts",
                "programs",
                "mission",
                "ordinances",
                "officials"
            ];

            if (!in_array($pageKey, $allowedPages, true)) {
                respond(false, "Invalid portal page.", [], 400);
            }

            $stmt = $pdo->prepare("
                DELETE FROM portal_pages WHERE page_key = ?
            ");

            $stmt->execute([$pageKey]);

            respond(true, "Portal page reset successfully.");
        }

        respond(false, "Unknown administrator action.", [], 400);
    }

    respond(false, "Unsupported request method.", [], 405);

} catch (PDOException $e) {

    error_log("Admin API database error: " . $e->getMessage());

    respond(false, "A database error occurred. Please try again.", [], 500);

} catch (Throwable $e) {

    error_log("Admin API error: " . $e->getMessage());

    respond(false, "An unexpected server error occurred.", [], 500);
}
