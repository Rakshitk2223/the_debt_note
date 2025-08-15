# Backend Instructions - The Debt Note

## Project Setup

Create a new Supabase project and configure the following components in order.

## Database Schema Creation

### Step 1: Create the profiles table

Navigate to the Supabase Table Editor and create a new table named `profiles` with the following columns:

- Add column `id` with type UUID, set as Primary Key, and configure it to reference `auth.users.id` from Supabase's built-in authentication table
- Add column `full_name` with type TEXT, allow null values
- Add column `avatar_url` with type TEXT, allow null values
- Add column `created_at` with type TIMESTAMPTZ, set default value to `now()`
- Add column `updated_at` with type TIMESTAMPTZ, set default value to `now()`

Enable Row Level Security on the profiles table.

### Step 2: Create the expenses table

Create a new table named `expenses` with the following columns:

- Add column `id` with type UUID, set as Primary Key, set default value to `gen_random_uuid()`
- Add column `description` with type TEXT, mark as NOT NULL
- Add column `amount` with type NUMERIC, mark as NOT NULL, set precision to handle currency values
- Add column `paid_by` with type UUID, mark as NOT NULL, create foreign key relationship to `profiles.id`
- Add column `created_at` with type TIMESTAMPTZ, set default value to `now()`
- Add column `updated_at` with type TIMESTAMPTZ, set default value to `now()`

Enable Row Level Security on the expenses table.

### Step 3: Create the expense_splits table

Create a new table named `expense_splits` with the following columns:

- Add column `id` with type BIGINT, set as Primary Key, enable identity/auto-increment
- Add column `expense_id` with type UUID, mark as NOT NULL, create foreign key relationship to `expenses.id` with CASCADE delete
- Add column `user_id` with type UUID, mark as NOT NULL, create foreign key relationship to `profiles.id`
- Add column `amount` with type NUMERIC, mark as NOT NULL, set precision to handle currency values
- Add column `created_at` with type TIMESTAMPTZ, set default value to `now()`

Enable Row Level Security on the expense_splits table.

## Authentication Configuration

### Step 4: Configure Google OAuth

In the Supabase Dashboard, navigate to Authentication settings and configure the Google provider:

- Enable the Google provider in the authentication providers section
- Add your Google OAuth client ID and client secret
- Configure the redirect URL to point to your application domain
- Set the site URL to your production domain

### Step 5: Create profile creation trigger

Create a database function that automatically creates a profile when a new user signs up via Google authentication:

Write a PostgreSQL function named `handle_new_user` that:
- Takes no parameters
- Returns a trigger type
- Checks if a profile already exists for the authenticated user ID
- If no profile exists, inserts a new row into the profiles table using the user's metadata from auth.users
- Extracts the full_name and avatar_url from the raw_user_meta_data JSON column
- Returns the NEW record

Create a trigger named `on_auth_user_created` that:
- Fires AFTER INSERT on the auth.users table
- Calls the handle_new_user function for each row

## Row Level Security Policies

### Step 6: Create RLS policies for profiles table

Create the following policies for the profiles table:

Create a policy named "Users can view all profiles" that:
- Allows SELECT operations
- Applies to authenticated users
- Has no additional conditions (allows viewing all profiles)

Create a policy named "Users can update own profile" that:
- Allows UPDATE operations
- Applies to authenticated users
- Includes condition that auth.uid() equals the id column

### Step 7: Create RLS policies for expenses table

Create the following policies for the expenses table:

Create a policy named "Users can view all expenses" that:
- Allows SELECT operations
- Applies to authenticated users
- Has no additional conditions (allows viewing all expenses)

Create a policy named "Users can insert expenses" that:
- Allows INSERT operations
- Applies to authenticated users
- Includes condition that auth.uid() equals the paid_by column

Create a policy named "Users can update own expenses" that:
- Allows UPDATE operations
- Applies to authenticated users
- Includes condition that auth.uid() equals the paid_by column

### Step 8: Create RLS policies for expense_splits table

Create the following policies for the expense_splits table:

Create a policy named "Users can view all expense splits" that:
- Allows SELECT operations
- Applies to authenticated users
- Has no additional conditions

Create a policy named "Users can insert expense splits" that:
- Allows INSERT operations
- Applies to authenticated users
- Has no additional conditions (authenticated users can create splits)

## Database Functions

### Step 9: Create add_expense function

Create a PostgreSQL function named `add_expense` that:
- Takes parameters: expense_description (text), expense_amount (numeric), split_user_ids (uuid array), split_amounts (numeric array)
- Returns the expense ID as UUID
- Begins a transaction
- Inserts a new expense record with the provided description, amount, and paid_by set to auth.uid()
- Captures the returned expense ID
- Loops through the split_user_ids array and corresponding split_amounts array
- For each pair, inserts a record into expense_splits with the expense_id, user_id, and amount
- Commits the transaction and returns the expense ID
- Handles errors by rolling back the transaction

Set the function security to DEFINER and grant execute permissions to authenticated users.

### Step 10: Create settle_debts function

Create a PostgreSQL function named `settle_debts` that:
- Takes parameters: payer_id (uuid), payee_id (uuid), settlement_amount (numeric)
- Returns boolean indicating success
- Begins a transaction
- Inserts a new expense record with description "Settlement Payment", amount as settlement_amount, and paid_by as payer_id
- Inserts two expense_splits records: one for the payer (negative amount) and one for the payee (positive amount)
- Commits the transaction and returns true
- Handles errors by rolling back the transaction and returning false

Set the function security to DEFINER and grant execute permissions to authenticated users.

### Step 11: Create get_user_balance function

Create a PostgreSQL function named `get_user_balance` that:
- Takes parameter: target_user_id (uuid)
- Returns a numeric value representing the user's net balance
- Calculates the total amount the user has paid by summing all expenses where paid_by equals target_user_id
- Calculates the total amount the user owes by summing all expense_splits where user_id equals target_user_id
- Returns the difference (amount paid minus amount owed)

Set the function security to DEFINER and grant execute permissions to authenticated users.

## API Endpoints Setup

### Step 12: Configure Supabase client connection

Set up the necessary environment variables for connecting to Supabase:
- SUPABASE_URL: Your project's API URL
- SUPABASE_ANON_KEY: Your project's anonymous public API key
- SUPABASE_SERVICE_ROLE_KEY: Your project's service role key (for server-side operations)

### Step 13: Enable real-time subscriptions

Enable real-time functionality for the following tables:
- Enable real-time for the expenses table
- Enable real-time for the expense_splits table
- Enable real-time for the profiles table

Configure real-time security to only allow authenticated users to subscribe to changes.

## Data Validation Rules

### Step 14: Add database constraints

Add the following check constraints:

For the expenses table:
- Add constraint to ensure amount is greater than 0
- Add constraint to ensure description is not empty

For the expense_splits table:
- Add constraint to ensure amount is greater than 0

### Step 15: Create indexes for performance

Create the following indexes:

For the expenses table:
- Create index on paid_by column
- Create index on created_at column

For the expense_splits table:
- Create index on expense_id column
- Create index on user_id column
- Create composite index on (expense_id, user_id)

## Testing Setup

### Step 16: Create test data

Set up sample data for development and testing:
- Create at least 3 test user profiles
- Create 5-10 sample expenses with various amounts and descriptions
- Create corresponding expense_splits records that demonstrate different splitting scenarios
- Ensure the data represents realistic hostel expense scenarios like meals, utilities, and shared purchases

### Step 17: Verify database operations

Test the following operations in the Supabase SQL editor:
- Verify that the add_expense function correctly creates expenses and splits
- Verify that the get_user_balance function returns accurate balances
- Test the settle_debts function with sample data
- Confirm that RLS policies prevent unauthorized access
- Verify that real-time subscriptions work correctly for table changes