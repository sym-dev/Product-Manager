# Security Specification for Icon Cyber & Printers

## 1. Data Invariants
- **Services & Products Catalog Integrity**: Only the authenticated bootstrapped admin (`kubwasimon@gmail.com` with email verified) is authorized to create, update, or delete services and products.
- **Order Security**: Anyone can create an order, but `totalPrice`, standard statuses, and individual parameters must be strictly sized, type-safe, and validated.
- **Inquiry Security**: Anyone can lodge an inquiry. Product/Service references must exist or be formatted securely, and lengths must be strictly capped.
- **Immortal Fields**: Once created, `createdAt` and `ownerId` cannot be changed on catalogs.
- **Admin Access**: Only users whose email is `kubwasimon@gmail.com` (and verified) can read all inquiries, read all orders, and perform updates to status tags.

---

## 2. The "Dirty Dozen" Payloads
Here are the 12 attack payloads designed to break our security invariants:

### Payload 1: Unauthorized Service Creation (Identity Spoofing)
An attacker attempts to insert a custom service catalog without being the registered admin.
```json
{
  "id": "malicious_service_1",
  "name": "Cheap Hacking Service",
  "description": "I bypass filters",
  "priceType": "fixed",
  "price": 0.01,
  "category": "Hacking",
  "createdAt": "2026-06-15T23:00:00Z",
  "updatedAt": "2026-06-15T23:00:00Z",
  "ownerId": "attacker_uid"
}
```

### Payload 2: Ghost Field Injection in Product Creation (Shadow Update)
An attacker attempts to inject a hidden privilege parameter `isAdmin: true` into a Product document.
```json
{
  "id": "book_1",
  "name": "Exercise Book A5",
  "description": "Standard school book",
  "price": 45,
  "stock": 100,
  "category": "Books",
  "imageUrl": "https://example.com/book.png",
  "createdAt": "2026-06-15T23:00:00Z",
  "updatedAt": "2026-06-15T23:00:00Z",
  "ownerId": "attacker_uid",
  "isAdmin": true
}
```

### Payload 3: Non-Admin Product Override (Privilege Escalation)
An authenticated customer attempts to change the price of high-end general school supplies from $1000 down to $1.
```json
// Target: /products/expensive_supply
{
  "price": 1
}
```

### Payload 4: Invalid Currency Value (Denial of Wallet / Fraud)
An attacker attempts to create an order with a negative total price.
```json
{
  "id": "order_fraud_1",
  "customerName": "Jane Doe",
  "customerEmail": "jane@example.com",
  "customerPhone": "0712345678",
  "items": [],
  "totalPrice": -9999.00,
  "status": "pending",
  "createdAt": "2026-06-15T23:00:00Z",
  "updatedAt": "2026-06-15T23:00:00Z"
}
```

### Payload 5: Resource Poisoning with Astronomical String IDs
An attacker attempts to inject a 2,000-character junk string as a Document ID to inflate indexing costs & exhaust credits.
```
Path: /products/A_REALLY_LONG_JUNK_STRING_OF_1000+_CHARACTERS_...
```

### Payload 6: Email Spoofing Attack on Admin Checks
An attacker signs up with the email `kubwasimon@gmail.com` but without setting `email_verified: true`, hoping the system grants them full database command controls.
```
FirebaseAuth Token: { "email": "kubwasimon@gmail.com", "email_verified": false }
```

### Payload 7: Client-Side Status Shortcutting (State Transition Hack)
An attacker attempts to modify a pending order they placed straight to `completed` without payment or admin actions.
```json
// Target: /orders/my_order_123
{
  "status": "completed"
}
```

### Payload 8: Immortal Field Mutation (createdAt Hijacking)
An attacker tries to update a service's `createdAt` timestamp to 10 years in the past.
```json
{
  "createdAt": "2016-06-15T23:00:00Z"
}
```

### Payload 9: PII Blanket Harvesting
A regular logged-in customer attempts to fetch or list all orders in the entire system to dump other customers' names, phones, and custom requests.
```
Operation: list /orders
Auth: customer_uid (unprivileged)
```

### Payload 10: Massive Unbounded Array Poisoning (Memory Exhaustion)
An attacker attempts to submit an order containing a list of 500,000 sub-items to crash memory parsing.
```json
{
  "items": [ ... 500k identical elements ... ]
}
```

### Payload 11: System Field Self-Assignment (Status Forge)
A customer attempts to submit a new inquiry with the initial status set directly to `resolved` or custom status fields to mess up triage metrics.
```json
{
  "status": "resolved"
}
```

### Payload 12: Invalid Timestamp Forgery
An attacker attempts to create an order that contains a client-side hardcoded timestamp instead of matching `request.time`.
```json
{
  "createdAt": "2035-12-31T23:59:59Z"
}
```

---

## 3. Test Runner Definition
Below is our test model which details our expectations when verifying these rules:

```typescript
import { assertFails, assertSucceeds, initializeTestApp } from "@firebase/rules-unit-testing";

describe("ICON CYBER & PRINTERS Security Tests", () => {
  const adminAuth = { uid: "admin_1", email: "kubwasimon@gmail.com", email_verified: true };
  const rogueAuth = { uid: "attacker_1", email: "kubwasimon@gmail.com", email_verified: false };
  const customerAuth = { uid: "customer_1", email: "user@example.com", email_verified: true };

  it("should block non-verified admin or customer from writing products", async () => {
    const db = initializeTestApp({ projectId: "bamboo-appliance-qjhcx", auth: rogueAuth }).firestore();
    await assertFails(db.doc("products/test_product").set({
      id: "test_product",
      name: "Book",
      description: "Standard book",
      price: 10,
      stock: 50,
      category: "Books",
      createdAt: new Date(),
      updatedAt: new Date(),
      ownerId: "attacker_1"
    }));
  });

  it("should allow verified admin to add products", async () => {
    const db = initializeTestApp({ projectId: "bamboo-appliance-qjhcx", auth: adminAuth }).firestore();
    await assertSucceeds(db.doc("products/test_product").set({
      id: "test_product",
      name: "Book",
      description: "Standard book",
      price: 10,
      stock: 50,
      category: "Books",
      createdAt: new Date(),
      updatedAt: new Date(),
      ownerId: "admin_1"
    }));
  });
});
```
