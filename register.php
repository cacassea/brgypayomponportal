
<?php

header("Content-Type: application/json; charset=UTF-8");

require_once "db.php";

function respond($success, $message, $status = 200) {
    http_response_code($status);

    echo json_encode([
        "success" => $success,
        "message" => $message
    ]);

    exit;
}

// Accept POST requests only.
if ($_SERVER["REQUEST_METHOD"] !== "POST") {
    respond(false, "Invalid request method.", 405);
}

// Read JSON sent by JavaScript.
$data = json_decode(file_get_contents("php://input"), true);

if (!is_array($data)) {
    respond(false, "Invalid request data.", 400);
}

// Get registration details.
$name = trim($data["name"] ?? "");
$email = strtolower(trim($data["email"] ?? ""));
$password = $data["password"] ?? "";

// Validate required fields.
if ($name === "" || $email === "" || $password === "") {
    respond(false, "Please complete all required fields.", 400);
}

// Validate full name.
if (strlen($name) < 2 || strlen($name) > 150) {
    respond(false, "Please enter a valid full name.", 400);
}

// Validate email.
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    respond(false, "Please enter a valid email address.", 400);
}

// Require Gmail address.
if (!str_ends_with($email, "@gmail.com")) {
    respond(false, "Please use a Gmail address ending in @gmail.com.", 400);
}

// Validate password.
if (strlen($password) < 8) {
    respond(false, "Password must be at least 8 characters long.", 400);
}

// Hash the password before saving.
$passwordHash = password_hash($password, PASSWORD_DEFAULT);

try {

    // Save the new resident account.
    $sql = "INSERT INTO users
            (full_name, email, password_hash, role)
            VALUES
            (:full_name, :email, :password_hash, 'resident')";

    $stmt = $pdo->prepare($sql);

    $stmt->execute([
        ":full_name" => $name,
        ":email" => $email,
        ":password_hash" => $passwordHash
    ]);

    respond(
        true,
        "Account created successfully! You can now log in."
    );

} catch (PDOException $e) {

    // Duplicate email address.
    if ($e->getCode() === "23000") {
        respond(
            false,
            "This email address is already registered.",
            409
        );
    }

    error_log("Registration error: " . $e->getMessage());

    respond(
        false,
        "Unable to create your account. Please try again later.",
        500
    );
}
