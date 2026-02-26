### Step 1: Update User Model

In `user.model.ts`, add the new role:

```typescript
export type UserRole = 'admin' | 'user' | 'owner'; // Add 'owner' role

export interface User {
  id: number;
  email: string;
  password: string;
  role: UserRole;
  profileImageUrl?: string;
  isEmailVerified?: boolean;
  emailVerifiedAt?: string; // ISO string
  reportPreference?: 'daily' | 'monthly' | 'none';
}
```

### Step 2: Modify User Service

In `user.service.ts`, ensure that the service can handle the new role. You may want to add methods that are specific to the owner role, such as managing tables and sessions.

```typescript
@Injectable({ providedIn: 'root' })
export class UserService {
  // Existing methods...

  // Example method for owner to manage tables
  manageTables(data: any): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/api/manage-tables`, data);
  }

  // Example method for owner to manage sessions
  manageSessions(data: any): Observable<any> {
    return this.http.post<any>(`${this.apiUrl}/api/manage-sessions`, data);
  }
}
```

### Step 3: Create Owner Component

Create a new component for the owner role. You can generate it using Angular CLI:

```bash
ng generate component owner
```

In `owner.component.ts`, implement the logic for managing tables and sessions:

```typescript
import { Component, OnInit } from '@angular/core';
import { UserService } from './user.service';

@Component({
  selector: 'app-owner',
  templateUrl: './owner.component.html',
  styleUrls: ['./owner.component.css']
})
export class OwnerComponent implements OnInit {
  tables: any[] = [];
  sessions: any[] = [];
  newTable: any = {};
  newSession: any = {};

  constructor(private userService: UserService) {}

  ngOnInit(): void {
    this.fetchTables();
    this.fetchSessions();
  }

  fetchTables(): void {
    // Fetch tables from the server
    this.userService.getTables().subscribe(tables => {
      this.tables = tables;
    });
  }

  fetchSessions(): void {
    // Fetch sessions from the server
    this.userService.getSessions().subscribe(sessions => {
      this.sessions = sessions;
    });
  }

  addTable(): void {
    this.userService.manageTables(this.newTable).subscribe(() => {
      this.fetchTables(); // Refresh the table list
      this.newTable = {}; // Reset the form
    });
  }

  addSession(): void {
    this.userService.manageSessions(this.newSession).subscribe(() => {
      this.fetchSessions(); // Refresh the session list
      this.newSession = {}; // Reset the form
    });
  }
}
```

### Step 4: Update Routing

In your routing module, add a route for the owner component:

```typescript
const routes: Routes = [
  // Other routes...
  { path: 'owner', component: OwnerComponent, canActivate: [AuthGuard] } // Ensure only owners can access
];
```

### Step 5: Implement UI

In `owner.component.html`, create a user-friendly interface for managing tables and sessions:

```html
<div>
  <h2>Manage Tables</h2>
  <form (ngSubmit)="addTable()">
    <input type="text" [(ngModel)]="newTable.name" placeholder="Table Name" required />
    <button type="submit">Add Table</button>
  </form>
  <ul>
    <li *ngFor="let table of tables">{{ table.name }}</li>
  </ul>

  <h2>Manage Sessions</h2>
  <form (ngSubmit)="addSession()">
    <input type="text" [(ngModel)]="newSession.name" placeholder="Session Name" required />
    <button type="submit">Add Session</button>
  </form>
  <ul>
    <li *ngFor="let session of sessions">{{ session.name }}</li>
  </ul>
</div>
```

### Step 6: Implement Cashier Functions

You will need to implement the detailed cashier functions in your backend API. Ensure that the API endpoints for managing tables and sessions are created and that they handle the logic for the owner role.

### Conclusion

With these steps, you will have successfully added a new "owner" role with access to cashier functions, along with a dynamic and user-friendly interface for managing tables and sessions. Make sure to test the implementation thoroughly to ensure that the permissions and functionalities work as expected.