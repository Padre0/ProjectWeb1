<?php
declare(strict_types=1);
require_once __DIR__ . '/bootstrap.php';

$input = json_decode((string) file_get_contents('php://input'), true);
if (!is_array($input)) {
    jsonResponse(['ok' => false, 'message' => 'Invalid JSON'], 400);
}

$action = (string) ($input['action'] ?? '');

if ($action === 'create') {
    requireCsrf();

    $contact = trim((string) ($input['contact'] ?? ''));
    $service = trim((string) ($input['service'] ?? ''));
    $method = (string) ($input['method'] ?? '');
    $amount = filter_var($input['amount'] ?? null, FILTER_VALIDATE_FLOAT);

    if (strlen($contact) < 3
        || strlen($contact) > 190
        || strlen($service) < 2
        || !in_array($method, ['qris', 'bank', 'ewallet'], true)
        || $amount === false
        || $amount < 10000) {
        jsonResponse(['ok' => false, 'message' => 'Data order tidak valid'], 422);
    }

    $orderCode = 'DZ-' . strtoupper(substr(bin2hex(random_bytes(6)), 0, 12));
    $stmt = database()->prepare(
        'INSERT INTO orders (order_code, contact, service, method, amount)
         VALUES (?, ?, ?, ?, ?)'
    );
    $stmt->execute([$orderCode, $contact, $service, $method, round((float) $amount, 2)]);

    jsonResponse([
        'ok' => true,
        'message' => 'Order berhasil dibuat',
        'order_code' => $orderCode,
    ], 201);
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

if ($action === 'list') {
    $status = trim((string) ($input['status'] ?? ''));
    $search = trim((string) ($input['search'] ?? ''));

    $sql = 'SELECT id, order_code, contact, service, method, amount, status, note, created_at
            FROM orders';
    $conditions = [];
    $params = [];

    if ($status && in_array($status, ['pending', 'paid', 'processing', 'completed', 'cancelled'], true)) {
        $conditions[] = 'status = ?';
        $params[] = $status;
    }
    if ($search !== '') {
        $conditions[] = '(order_code LIKE ? OR contact LIKE ? OR service LIKE ?)';
        $params[] = '%' . $search . '%';
        $params[] = '%' . $search . '%';
        $params[] = '%' . $search . '%';
    }
    if ($conditions) {
        $sql .= ' WHERE ' . implode(' AND ', $conditions);
    }
    $sql .= ' ORDER BY created_at DESC';

    $statement = $pdo->prepare($sql);
    $statement->execute($params);
    $orders = $statement->fetchAll();

    $stats = [
        'total' => (int) $pdo->query('SELECT COUNT(*) FROM orders')->fetchColumn(),
        'pending' => (int) $pdo->query("SELECT COUNT(*) FROM orders WHERE status = 'pending'")->fetchColumn(),
        'processing' => (int) $pdo->query("SELECT COUNT(*) FROM orders WHERE status = 'processing'")->fetchColumn(),
        'completed' => (int) $pdo->query("SELECT COUNT(*) FROM orders WHERE status = 'completed'")->fetchColumn(),
    ];

    jsonResponse(['ok' => true, 'stats' => $stats, 'orders' => $orders]);
}

if ($action === 'update') {
    $orderId = filter_var($input['order_id'] ?? null, FILTER_VALIDATE_INT);
    $status = (string) ($input['status'] ?? '');
    $note = trim((string) ($input['note'] ?? ''));

    if (!$orderId || !in_array($status, ['pending', 'paid', 'processing', 'completed', 'cancelled'], true)) {
        jsonResponse(['ok' => false, 'message' => 'Data order tidak valid'], 422);
    }

    $stmt = $pdo->prepare('UPDATE orders SET status = ?, note = ? WHERE id = ?');
    $stmt->execute([$status, $note !== '' ? $note : null, $orderId]);
    jsonResponse(['ok' => true, 'message' => 'Status order diperbarui']);
}

jsonResponse(['ok' => false, 'message' => 'Action tidak valid'], 400);
