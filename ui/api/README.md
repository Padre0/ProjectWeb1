# Backend PHP & MySQL

1. Import `database.sql` pada MySQL/MariaDB.
2. Set environment variables: `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`.
3. Pastikan PHP mendukung PDO MySQL.
4. Hosting harus mendukung PHP dan file `.php`.
5. Upload folder `ui` beserta folder `api` ke hosting.

Endpoint:

- `api/auth.php`: login, register, logout, dan session
- `api/orders.php`: membuat, melihat, dan memperbarui order
- `api/admin.php`: data akun admin lama

Gunakan HTTPS di produksi dan jangan menyimpan kredensial database di file frontend.
