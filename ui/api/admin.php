<?php
declare(strict_types=1);
require_once __DIR__ . '/bootstrap.php';

$input = json_decode((string) file_get_contents('php://input'), true);
if (!is_array($input)) {
    jsonResponse(['ok' => false, 'message' => 'Invalid JSON'], 400);
}

if (!isset($_SESSION['user_id'])) {
    jsonResponse(['ok' => false, 'message' => 'Silakan login terlebih dahulu'], 401);
}

$pdo = database();
$stmt = $pdo->prepare('SELECT role FROM users WHERE id = ?');
$stmt->execute([$_SESSION['user_id']]);
$actor = $stmt->fetch();

if (!$actor || $actor['role'] !== 'admin') {
    jsonResponse(['ok' => false, 'message' => 'Akses admin ditolak'], 403);
}

requireCsrf();
$action = (string) ($input['action'] ?? '');

if ($action === 'overview') {
    $stats = [
        'users' => (int) $pdo->query('SELECT COUNT(*) FROM users')->fetchColumn(),
        'admins' => (int) $pdo->query("SELECT COUNT(*) FROM users WHERE role = 'admin'")->fetchColumn(),
        'transactions' => (int) $pdo->query('SELECT COUNT(*) FROM wallet_transactions')->fetchColumn(),
        'pending' => (int) $pdo->query("SELECT COUNT(*) FROM wallet_transactions WHERE status = 'pending'")->fetchColumn(),
    ];

    $users = $pdo->query(
        'SELECT id, email, role, account_status, balance, created_at
         FROM users ORDER BY created_at DESC LIMIT 100'
    )->fetchAll();

    $transactions = $pdo->query(
        'SELECT t.id, u.email, t.type, t.method, t.amount, t.fee, t.status, t.reference, t.created_at
         FROM wallet_transactions t
         JOIN users u ON u.id = t.user_id
         ORDER BY t.created_at DESC LIMIT 100'
    )->fetchAll();

    jsonResponse([
        'ok' => true,
        'stats' => $stats,
        'users' => $users,
        'transactions' => $transactions,
    ]);
}

if ($action === 'set_status') {
    $userId = filter_var($input['user_id'] ?? null, FILTER_VALIDATE_INT);
    $status = (string) ($input['status'] ?? '');

    if (!$userId || !in_array($status, ['active', 'inactive'], true)) {
        jsonResponse(['ok' => false, 'message' => 'Data status tidak valid'], 422);
    }

    $stmt = $pdo->prepare(
        'UPDATE users SET account_status = ? WHERE id = ? AND role != ?'
    );
    $stmt->execute([$status, $userId, 'admin']);
    jsonResponse(['ok' => true, 'message' => 'Status akun diperbarui']);
}

jsonResponse(['ok' => false, 'message' => 'Action tidak valid'], 400);
