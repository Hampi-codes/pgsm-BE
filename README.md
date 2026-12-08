# NestHub · PG marketplace API

This Express 5 and TypeScript API powers NestHub's public PG listings, owner workspaces, and super-admin review queue. MongoDB stores properties, room types, rooms with embedded beds, and user accounts. The frontend builds its 3D blueprint from the same floor, room, and bed inventory used to calculate listing availability.

## Run locally

Use Node.js 22.12+, npm, a MongoDB database, and Cloudinary credentials for property photo uploads. From the backend repository, run:

```sh
npm install
cp .env.example .env
```

| Setting | Purpose |
| --- | --- |
| `MONGO_URI` | MongoDB connection string, including the intended database |
| `JWT_SECRET` | Secret used to sign and verify access and refresh tokens |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Cloudinary image uploads |
| `PORT` | HTTP port, default `5001` |
| `ADMIN_PASSWORD` | Set in the environment or local `.env` when seeding a new admin. Minimum eight characters. |

For a fresh database, confirm the super-admin email in [admin account configuration](config/adminAccount.ts), then run `npm run seed:admin`. The seed preserves an existing admin's password. Start development with `npm run dev` for TypeScript watch mode. For a production-style start, run `npm run build` followed by `npm start`. The start script serves compiled code from `dist/`, so rebuild and restart after changing routes.

Check the service at [the health endpoint](http://localhost:5001/) and public inventory at [the listings endpoint](http://localhost:5001/api/pgs).

## Ownership and publication

Public signup creates an owner account. Email is the unique login identifier, passwords are hashed with bcrypt, and display names can repeat. An optional profile mobile number supplies the frontend's default PG contact. Protected requests use `Authorization: Bearer <access-token>`.

Each PG belongs to one account. Room types and rooms belong to a PG, and bed management follows the parent property's permissions. Public listing queries include published PGs only. The owner and admin can preview private inventory. Public room responses omit resident names.

| Action | Who can perform it | Result |
| --- | --- | --- |
| Create a PG | Signed-in owner or admin | Private draft |
| Submit a draft | Owner of the PG or admin | Pending review, with an optional private remark of up to 500 characters |
| Withdraw a submission | Owner of the PG or admin | Editable draft |
| Return a submission | Admin | Editable draft with a required reason of up to 1,000 characters |
| Approve a submission | Admin | Public listing |

Pending listings are locked for editing. Updates to an approved PG, its menu, and its inventory take effect immediately. The workspace endpoint restricts owners to their listings and supplies creator labels for published listings in the admin workspace.

## Inventory and amenities

- Room types define beds per room, base rent per bed, and room amenities. Rooms can be created individually or generated across floors. The ground floor is floor zero.
- Beds track vacancy, occupancy, and upcoming vacancy. A bed rent override takes precedence over the room override, then the room-type rent. Inventory changes refresh the PG's starting rent, sold-out status, and aggregated room amenities. Managers can also set a manual sold-out override.
- PGs accept built-in and custom amenities. The private suggestions endpoint derives custom names from the signed-in owner's saved PGs. Published listings expose their selected amenities to visitors.
- Each PG can store a weekly breakfast, lunch, and dinner menu. The frontend CSV importer uses the same menu update endpoint as manual edits.

## API reference

All paths below are relative to `/api`. Public reads of a specific PG or its inventory require the listing to be published unless the caller manages it.

| Resource | Methods and paths |
| --- | --- |
| Accounts | `POST /auth/signup`, `POST /auth/login`, `POST /auth/refresh-token`, `PATCH /auth/profile`, `POST /auth/update-password` |
| Discovery | `GET /pgs`, `GET /pgs/:id`. List query parameters include `pgTypes`, `amenities`, `availability`, and `sortBy`. |
| Workspace and review | `GET /pgs/workspace`, `POST /pgs/:id/review` |
| Property management | `POST /pgs`, `PUT /pgs/:id`, `DELETE /pgs/:id`, `PUT /pgs/:id/menu` |
| Room types | `GET` or `POST /pgs/:pgId/room-types`, `PUT` or `DELETE /room-types/:id` |
| Rooms and beds | `GET` or `POST /pgs/:pgId/rooms`, `POST /pgs/:pgId/rooms/generate`, `PUT` or `DELETE /rooms/:id`, `PUT /rooms/:id/beds/:bedId` |
| Amenities | `GET /amenities/pg`, `GET /amenities/room-type`, authenticated `GET /amenities/mine` |

The review endpoint takes an `action` of `submit`, `withdraw`, `return`, or `approve`. For example, an owner can send:

```json
{"action": "submit", "remark": "The new floor and weekly menu are ready to review."}
```

## Existing databases

Startup backfills a missing admin email from the configured account and removes the legacy unique username index. It also assigns eligible legacy listings and published PGs with missing owner records to the super admin. Valid owner assignments are preserved. The migration runs against the database selected by `MONGO_URI`. See the [startup sequence](index.ts) and [published-owner repair](utils/repairPublishedOwners.ts).

The backend package uses the ISC license.
