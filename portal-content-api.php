
<?php

session_start();

header("Content-Type: application/json; charset=UTF-8");

ini_set("display_errors", "0");
error_reporting(E_ALL);

require_once "db.php";

function respond($success, $message, $data = [], $status = 200) {
    http_response_code($status);

    echo json_encode([
        "success" => $success,
        "message" => $message,
        "data" => $data
    ]);

    exit;
}

// Only logged-in residents can access this endpoint.
if (!isset($_SESSION["user_id"])) {
    respond(false, "Please log in first.", [], 401);
}

if (($_SESSION["role"] ?? "") !== "resident") {
    respond(false, "Access denied.", [], 403);
}

if ($_SERVER["REQUEST_METHOD"] !== "GET") {
    respond(false, "Invalid request method.", [], 405);
}

try {

    // Retrieve announcements from MySQL.
    $announcementStmt = $pdo->query(
        "SELECT
            a.id,
            a.title,
            a.category,
            a.message,
            a.created_at,
            u.full_name AS author
         FROM announcements a
         LEFT JOIN users u ON a.author_id = u.id
         ORDER BY a.created_at DESC"
    );

    $announcements = [];

    foreach ($announcementStmt->fetchAll() as $row) {
        $announcements[] = [
            "id" => $row["id"],
            "title" => $row["title"],
            "category" => $row["category"],
            "message" => $row["message"],
            "date" => $row["created_at"],
            "author" => $row["author"] ?? "Barangay Administrator"
        ];
    }

    // Retrieve published barangay portal pages.
    $pageStmt = $pdo->query(
        "SELECT page_key, title, content
         FROM portal_pages
         ORDER BY page_key ASC"
    );

    $pages = [];

    foreach ($pageStmt->fetchAll() as $row) {

        $content = json_decode($row["content"] ?? "", true);

        if (!is_array($content)) {
            $content = [];
        }

        $pages[$row["page_key"]] = [
            "title" => $row["title"],
            "description" => $content["description"] ?? "",
            "body" => $content["body"] ?? ""
        ];
    }

    respond(
        true,
        "Portal content retrieved successfully.",
        [
            "announcements" => $announcements,
            "pages" => $pages
        ]
    );

} catch (Throwable $e) {

    error_log("Portal content retrieval error: " . $e->getMessage());

    respond(
        false,
        "Unable to retrieve portal content.",
        [],
        500
    );
}
