
<?php

session_start();

header("Content-Type: application/json; charset=UTF-8");

require_once "db.php";

function respond($success, $message, $status = 200, $user = null) {
    http_response_code($status);

    echo json_encode([
        "success" => $success,
        "message" => $message,
        "user" => $user
    ]);

    exit;
}

if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    respond(false, "Invalid request method.", 405);
}

$data = json_decode(file_get_contents("php://input"), true);

if (!is_array($data)) {
    respond(false, "Invalid request data.", 400);
}

$email = strtolower(trim($data["email"] ?? ""));
$password = $data["password"] ?? "";

if ($email === "" || $password === "") {
    respond(false, "Please enter your email and password.", 400);
}

try {
    $stmt = $pdo->prepare(
        "SELECT id, full_name, email, password_hash, role
         FROM users
         WHERE email = :email
         LIMIT 1"
    );

    $stmt->execute([":email" => $email]);

    $user = $stmt->fetch();

    if (!$user || !password_verify($password, $user["password_hash"])) {
        respond(false, "Incorrect email or password.", 401);
    }

    session_regenerate_id(true);

    $_SESSION["user_id"] = $user["id"];
    $_SESSION["full_name"] = $user["full_name"];
    $_SESSION["email"] = $user["email"];
    $_SESSION["role"] = $user["role"];

    respond(true, "Login successful!", 200, [
        "id" => $user["id"],
        "name" => $user["full_name"],
        "email" => $user["email"],
        "role" => $user["role"]
    ]);

} catch (PDOException $e) {
    error_log("Login error: " . $e->getMessage());
    respond(false, "Unable to log in. Please try again later.", 500);
}
