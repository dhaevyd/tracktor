# Authentication

Tracktor uses username/password authentication with session management for secure access.

## Features

- **Username/Password Authentication**: Secure login credentials
- **Session Management**: HTTP-only secure session cookies
- **User Registration**: First time account creation through web interface
- **Password Hashing**: Bcrypt-based password security
- **Session Expiration**: Automatic expiration after 30 days of inactivity

## First Run

A new install opens on **Set up Glovebox**. The account created there is the first admin, and is then
taken through units, tabs, a first vehicle and adding other people. Sign-up closes after that: every
other account is added by an admin.

## Users and Roles

Admins manage accounts in Settings, under **Users**. Everyone changes their own username and password
under **Profile**, which is all of Settings that members and viewers see. This exists on the server only; the
standalone Android app has no accounts.

| Role   | Can do                                                                               |
| ------ | ------------------------------------------------------------------------------------ |
| Owner  | Everything an admin can. No one else can change, reset or delete the owner           |
| Admin  | Everything: all vehicles, settings, notification providers, import and export, users |
| Member | See their vehicles, add records and vehicles, and change or delete what they added   |
| Viewer | See their vehicles and records                                                       |

Each vehicle and record keeps who added it (`created_by`). A member can change or delete a record only
if they added it, and edit a vehicle only if they added it; deleting a vehicle is always for admins.
Anything added before 1.9.3 has no author, so only admins can change it.

The owner is the account an install already had when it was upgraded to the version with roles. Any
further accounts it had become admins. The owner role cannot be given to anyone.

A person added by an admin gets a temporary password. Until they replace it at their first sign-in,
they can do nothing else. Resetting a password signs that person out and works the same way.

With `TRACKTOR_DISABLE_AUTH=true` there are no accounts, so everyone has full access and user
management is unavailable.

## Backups

An export (user menu, **Tools**) holds the vehicles, records, reminders, settings, notification providers
and accounts with their password hashes, and the attached files. It never holds sign-in sessions. Give it a
password, or keep it somewhere private: without one, anyone with the file can read it.

An import shows what is in the file before it replaces anything. It replaces the vehicles, records and
accounts, adds back missing attached files and leaves the settings alone. Anyone whose account is still
there afterwards stays signed in.

## API Endpoints

### Login

```http
POST /api/auth
Content-Type: application/json

{
  "username": "your_username",
  "password": "your_password"
}
```

### Logout

```http
DELETE /api/auth
```

### Check Authentication Status

```http
GET /api/auth
```

## Session Management

- Sessions stored in database and linked to user accounts
- HTTP-only secure cookies (in production)
- Automatic session refresh when approaching expiration
- Sessions invalidated on logout

## Security

- **Password Hashing**: Bcrypt with salt rounds
- **Session Tokens**: Cryptographically secure tokens
- **Automatic Cleanup**: Expired sessions removed automatically
- **CSRF Protection**: Built-in session cookie protection

## Configuration

**Environment Variable**: `TRACKTOR_DISABLE_AUTH`

- Set to `true` to disable authentication (not recommended for production)
- Default: `false`

## Troubleshooting

**Login Issues**:

- Verify user account exists
- Confirm username and password are correct
- Clear browser cookies if experiencing session issues

### Session Expired

- Sessions expire after 30 days of inactivity
- Simply log in again to create a new session

### API Access Issues

- Ensure you're including session cookies in your API requests
- Check that your session hasn't expired
- Verify the API endpoint URLs are correct
