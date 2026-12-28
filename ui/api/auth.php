<?php
declare(strict_types=1);
require_once __DIR__ . '/bootstrap.php';

$input = json_decode((string) file_get_contents('php://input'), true);
if (!is_array($input)) {
    jsonResponse(['ok' => false, 'message' => 'Invalid JSON'], 400);
}

$action = (string) ($input['action'] ?? '');

if ($action === 'session') {
    if (!isset($_SESSION['user_id'])) {
        jsonResponse(['ok' => true, 'authenticated' => false, 'csrf' => $_SESSION['csrf'] ?? '']);
    }

    $stmt = database()->prepare(
        'SELECT id, email, balance, role, account_status FROM users WHERE id = ?'
    );
    $stmt->execute([$_SESSION['user_id']]);
    $user = $stmt->fetch();

    jsonResponse([
        'ok' => true,
        'authenticated' => (bool) $user,
        'user' => $user ?: null,
        'csrf' => $_SESSION['csrf'] ?? '',
    ]);
}

requireCsrf();

if ($action === 'register') {
    $email = strtolower(trim((string) ($input['email'] ?? '')));
    $password = (string) ($input['password'] ?? '');
    $confirmPassword = (string) ($input['confirm_password'] ?? '');

    if (!filter_var($email, FILTER_VALIDATE_EMAIL)
        || strlen($password) < 6
        || !hash_equals($password, $confirmPassword)) {
        jsonResponse(['ok' => false, 'message' => 'Email atau password tidak valid'], 422);
    }

    try {
        $stmt = database()->prepare(
            'INSERT INTO users (email, password_hash, balance) VALUES (?, ?, 0)'
        );
        $stmt->execute([$email, password_hash($password, PASSWORD_DEFAULT)]);
        $_SESSION['user_id'] = (int) database()->lastInsertId();
        jsonResponse(['ok' => true, 'message' => 'Akun berhasil dibuat']);
    } catch (PDOException $error) {
        if ((int) ($error->errorInfo[1] ?? 0) === 1062) {
            jsonResponse(['ok' => false, 'message' => 'Email sudah terdaftar'], 409);
        }
        jsonResponse(['ok' => false, 'message' => 'Gagal membuat akun'], 500);
    }
}

if ($action === 'login') {
    $email = strtolower(trim((string) ($input['email'] ?? '')));
    $password = (string) ($input['password'] ?? '');

    $stmt = database()->prepare(
        'SELECT id, password_hash, role, account_status FROM users WHERE email = ?'
    );
    $stmt->execute([$email]);
    $user = $stmt->fetch();

    if (!$user
        || !password_verify($password, (string) $user['password_hash'])
        || $user['account_status'] !== 'active') {
        jsonResponse(['ok' => false, 'message' => 'Email atau password salah'], 401);
    }

    session_regenerate_id(true);
    $_SESSION['user_id'] = (int) $user['id'];
    jsonResponse(['ok' => true, 'message' => 'Login berhasil']);
}

if ($action === 'logout') {
    session_unset();
    session_destroy();
    jsonResponse(['ok' => true, 'message' => 'Logout berhasil']);
}

jsonResponse(['ok' => false, 'message' => 'Action tidak valid'], 400);
