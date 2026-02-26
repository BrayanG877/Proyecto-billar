### 1. Update User Model

First, update the `UserRole` type in `user.model.ts` to include the new "owner" role.

```typescript
// user.model.ts
export type UserRole = 'admin' | 'user' | 'owner';
```

### 2. Create Owner Component

Create a new component for the owner interface. This component will manage tables and sessions.

```bash
ng generate component owner
```

### 3. Implement Owner Component

In the newly created `owner.component.ts`, implement the logic for managing tables and sessions.

```typescript
// owner.component.ts
import { Component, OnInit } from '@angular/core';
import { UserService } from './user.service';
import { UserRole } from './user.model';

@Component({
  selector: 'app-owner',
  templateUrl: './owner.component.html',
  styleUrls: ['./owner.component.css']
})
export class OwnerComponent implements OnInit {
  tables: any[] = [];
  sessions: any[] = [];
  message: string = '';

  constructor(private userService: UserService) {}

  ngOnInit(): void {
    this.fetchTables();
    this.fetchSessions();
  }

  fetchTables(): void {
    // Fetch tables from the server
    this.userService.getTables().subscribe({
      next: (resp) => {
        if (resp?.success) {
          this.tables = resp.tables || [];
        } else {
          console.warn('Unexpected response fetching tables:', resp);
        }
      },
      error: (error) => {
        console.error('Error fetching tables:', error);
      }
    });
  }

  fetchSessions(): void {
    // Fetch sessions from the server
    this.userService.getSessions().subscribe({
      next: (resp) => {
        if (resp?.success) {
          this.sessions = resp.sessions || [];
        } else {
          console.warn('Unexpected response fetching sessions:', resp);
        }
      },
      error: (error) => {
        console.error('Error fetching sessions:', error);
      }
    });
  }

  // Additional methods for managing tables and sessions can be added here
}
```

### 4. Create Owner Template

Create a user-friendly interface in `owner.component.html` for managing tables and sessions.

```html
<!-- owner.component.html -->
<div class="owner-container">
  <h2>Owner Dashboard</h2>

  <div class="tables-section">
    <h3>Manage Tables</h3>
    <ul>
      <li *ngFor="let table of tables">
        Table ID: {{ table.id }} - Status: {{ table.status }}
        <!-- Add buttons for actions like edit, delete, etc. -->
      </li>
    </ul>
  </div>

  <div class="sessions-section">
    <h3>Manage Sessions</h3>
    <ul>
      <li *ngFor="let session of sessions">
        Session ID: {{ session.id }} - User: {{ session.userEmail }}
        <!-- Add buttons for actions like end session, etc. -->
      </li>
    </ul>
  </div>

  <div *ngIf="message">{{ message }}</div>
</div>
```

### 5. Update User Service

Add methods in `user.service.ts` to handle fetching tables and sessions.

```typescript
// user.service.ts
getTables(): Observable<any> {
  return this.http.get<any>(`${this.apiUrl}/api/tables`);
}

getSessions(): Observable<any> {
  return this.http.get<any>(`${this.apiUrl}/api/sessions`);
}
```

### 6. Implement Cashier Functions

You will need to implement the cashier functions in your backend. This typically involves creating new API endpoints in your Express server to handle operations related to tables and sessions.

For example, you might create endpoints like:

- `POST /api/tables` to create a new table
- `PUT /api/tables/:id` to update a table
- `DELETE /api/tables/:id` to delete a table
- `GET /api/sessions` to fetch active sessions
- `POST /api/sessions` to create a new session

### 7. Update Routing

Ensure that the new owner component is accessible through your routing module.

```typescript
// app-routing.module.ts
const routes: Routes = [
  // other routes
  { path: 'owner', component: OwnerComponent, canActivate: [AuthGuard] }, // Ensure only owners can access
];
```

### 8. Update Authentication Logic

Make sure that your authentication logic allows users with the "owner" role to access the owner dashboard. This may involve updating your session management and role-checking logic.

### 9. Style the Owner Interface

Add styles in `owner.component.css` to make the interface user-friendly.

```css
/* owner.component.css */
.owner-container {
  padding: 20px;
}

.tables-section, .sessions-section {
  margin-bottom: 20px;
}

h2, h3 {
  color: #333;
}
```

### 10. Testing

Finally, test the new functionality thoroughly to ensure that the owner role can manage tables and sessions as expected.

### Conclusion

By following these steps, you will have implemented a new "owner" user role with access to cashier functions, including a dynamic and user-friendly interface for managing tables and sessions. Make sure to adapt the code snippets to fit your existing application structure and logic.