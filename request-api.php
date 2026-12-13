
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

// Verify PHP session.
if (!isset($_SESSION["user_id"])) {
    respond(false, "Please log in first.", [], 401);
}

// Only residents can submit and view their own requests.
if (($_SESSION["role"] ?? "") !== "resident") {
    respond(false, "Access denied.", [], 403);
}

// Generate a CSRF token for this session.
if (empty($_SESSION["request_csrf_token"])) {
    $_SESSION["request_csrf_token"] = bin2hex(random_bytes(32));
}

// GET: Retrieve requests belonging to the logged-in resident.
if ($_SERVER["REQUEST_METHOD"] === "GET") {

    try {
        $stmt = $pdo->prepare(
            "SELECT id, request_code, document_type, purpose,
                    notes, status, submitted_at
             FROM document_requests
             WHERE user_id = ?
             ORDER BY submitted_at DESC"
        );

        $stmt->execute([$_SESSION["user_id"]]);

        $requests = [];

        foreach ($stmt->fetchAll() as $row) {
            $requests[] = [
                "id" => $row["request_code"],
                "document" => $row["document_type"],
                "purpose" => $row["purpose"],
                "notes" => $row["notes"],
                "status" => $row["status"],
                "date" => $row["submitted_at"]
            ];
        }

        respond(true, "Requests retrieved successfully.", [
            "requests" => $requests,
            "csrf_token" => $_SESSION["request_csrf_token"]
        ]);

    } catch (Throwable $e) {
        error_log("Request retrieval error: " . $e->getMessage());
        respond(false, "Unable to retrieve your requests.", [], 500);
    }
}

// POST: Submit a new document request.
if ($_SERVER["REQUEST_METHOD"] === "POST") {

    $token = $_SERVER["HTTP_X_CSRF_TOKEN"] ?? "";

    if (!hash_equals($_SESSION["request_csrf_token"], $token)) {
        respond(false, "Invalid security token. Please refresh the page.", [], 403);
    }

    $input = json_decode(file_get_contents("php://input"), true);

    if (!is_array($input)) {
        respond(false, "Invalid request data.", [], 400);
    }

    $documentType = trim($input["document"] ?? "");
    $purpose = trim($input["purpose"] ?? "");
    $notes = trim($input["notes"] ?? "");

    if ($documentType === "" || $purpose === "") {
        respond(false, "Please complete the required fields.", [], 422);
    }

    if (mb_strlen($documentType) > 100 || mb_strlen($purpose) > 150) {
        respond(false, "Some request fields are too long.", [], 422);
    }

   $allowedDocuments = [
    "Barangay Clearance",
    "Certificate of Residency",
    "Certificate of Indigency"
];
    if (!in_array($documentType, $allowedDocuments, true)) {
        respond(false, "Invalid document type.", [], 422);
    }

    if (mb_strlen($notes) > 5000) {
        respond(false, "Your additional notes are too long.", [], 422);
    }

    try {
        $requestCode = "REQ-" . strtoupper(bin2hex(random_bytes(5)));

        $stmt = $pdo->prepare(
            "INSERT INTO document_requests
            (request_code, user_id, document_type, purpose, notes, status)
            VALUES (?, ?, ?, ?, ?, 'Pending')"
        );

        $stmt->execute([
            $requestCode,
            $_SESSION["user_id"],
            $documentType,
            $purpose,
            $notes
        ]);

        respond(true, "Your request has been submitted successfully.", [
            "id" => $requestCode,
            "document" => $documentType,
            "purpose" => $purpose,
            "notes" => $notes,
            "status" => "Pending",
            "date" => date("Y-m-d H:i:s")
        ]);

    } catch (Throwable $e) {
        error_log("Request submission error: " . $e->getMessage());
        respond(false, "Unable to submit your request. Please try again.", [], 500);
    }
}

respond(false, "Invalid request method.", [], 405);
