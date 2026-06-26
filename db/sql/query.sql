-- name: CreateUser :one
INSERT INTO users (id, email, password, first_name, last_name, configs)
VALUES ($1, $2, $3, $4, $5, $6)
RETURNING *;

-- name: GetUser :one
SELECT * FROM users
WHERE id = $1 LIMIT 1;

-- name: GetUserByEmail :one
SELECT * FROM users
WHERE email = $1 LIMIT 1;

-- name: GetUserByAuth :one
SELECT u.* FROM users u
JOIN user_authentications ua ON u.id = ua.user_id
WHERE ua.provider = $1 AND ua.provider_user_id = $2 LIMIT 1;

-- name: CreateUserAuth :one
INSERT INTO user_authentications (id, user_id, provider, provider_user_id)
VALUES ($1, $2, $3, $4)
RETURNING *;

-- name: UpdateUser :one
UPDATE users
SET first_name = $2, last_name = $3, configs = $4
WHERE id = $1
RETURNING *;

-- name: DeleteUser :exec
DELETE FROM users
WHERE id = $1;

-- name: CreateTag :one
INSERT INTO tags (id, user_id, label, color)
VALUES ($1, $2, $3, $4)
RETURNING *;

-- name: GetTag :one
SELECT * FROM tags
WHERE id = $1 LIMIT 1;

-- name: ListTags :many
SELECT * FROM tags
WHERE user_id = $1
ORDER BY label ASC;

-- name: UpdateTag :one
UPDATE tags
SET label = $2, color = $3
WHERE id = $1
RETURNING *;

-- name: DeleteTag :exec
DELETE FROM tags
WHERE id = $1;

-- name: CreateTodo :one
INSERT INTO todo (id, user_id, tag_id, text, due_time, priority)
VALUES ($1, $2, $3, $4, $5, $6)
RETURNING *;

-- name: GetTodo :one
SELECT * FROM todo
WHERE id = $1 LIMIT 1;

-- name: ListTodos :many
SELECT * FROM todo
WHERE user_id = $1
ORDER BY created_at DESC;

-- name: UpdateTodo :one
UPDATE todo
SET tag_id = $2, text = $3, due_time = $4, priority = $5, is_completed = $6
WHERE id = $1
RETURNING *;

-- name: DeleteTodo :exec
DELETE FROM todo
WHERE id = $1;

-- name: CreateRefreshToken :one
INSERT INTO refresh_tokens (id, user_id, token_hash, parent_id, replaced_by, expires_at)
VALUES ($1, $2, $3, $4, $5, $6)
RETURNING *;

-- name: GetRefreshTokenByHash :one
SELECT * FROM refresh_tokens
WHERE token_hash = $1 LIMIT 1;

-- name: RevokeRefreshToken :exec
UPDATE refresh_tokens
SET is_revoked = true
WHERE id = $1;

-- name: UpdateRefreshTokenReplacement :exec
UPDATE refresh_tokens
SET replaced_by = $2, is_revoked = true
WHERE id = $1;

-- name: CreateAuditTrail :one
INSERT INTO audit_trails (id, user_id, action, "from", "to")
VALUES ($1, $2, $3, $4, $5)
RETURNING *;

-- name: ListAuditTrails :many
SELECT * FROM audit_trails
WHERE user_id = $1
ORDER BY created_at DESC;
