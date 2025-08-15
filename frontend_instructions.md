# Frontend Instructions - The Debt Note

## Project Setup

### Step 1: Initialize Next.js project

Create a new Next.js application using the App Router with TypeScript and Tailwind CSS configured. Use the create-next-app command with the appropriate flags for TypeScript and Tailwind CSS support.

### Step 2: Install required dependencies

Install the following packages using npm or yarn:
- @supabase/supabase-js for database operations
- @supabase/ssr for server-side rendering support
- lucide-react for icons
- class-variance-authority and clsx for utility functions
- @types/node for TypeScript support

### Step 3: Configure environment variables

Create a .env.local file in the root directory with the following variables:
- NEXT_PUBLIC_SUPABASE_URL: Your Supabase project URL
- NEXT_PUBLIC_SUPABASE_ANON_KEY: Your Supabase anonymous public key

## Supabase Configuration

### Step 4: Create Supabase client utilities

Create a utils directory in the root and add a supabase directory inside it.

In the supabase directory, create a client.ts file that:
- Exports a function createClient that creates and returns a Supabase client instance
- Uses the environment variables for URL and anonymous key
- Configures the client for browser usage

Create a server.ts file that:
- Exports a function createClient that creates a Supabase client for server-side usage
- Handles cookies properly for server-side rendering
- Uses the cookies() function from next/headers

### Step 5: Create authentication context

Create a contexts directory in the src or root directory.

Create an AuthContext.tsx file that:
- Defines a TypeScript interface for the auth context including user, session, and loading states
- Creates a React context for authentication
- Exports a provider component that manages authentication state
- Uses useEffect to listen for auth state changes
- Handles loading states during authentication checks
- Provides methods for signing in and signing out

## Page Structure

### Step 6: Create root page component

In app/page.tsx, create the landing page component that:
- Checks if the user is already authenticated using the Supabase client
- If authenticated, redirects to the dashboard page using Next.js navigation
- If not authenticated, renders a welcome message and login button
- Uses server-side rendering to check authentication status
- Implements proper error handling for authentication checks

### Step 7: Create dashboard page

In app/dashboard/page.tsx, create the main dashboard component that:
- Verifies user authentication server-side and redirects to home if not authenticated
- Fetches initial data including all expenses, expense splits, and user profiles
- Renders the Header, BalanceSummary, AddExpenseModal trigger, and ExpenseList components
- Implements real-time subscriptions to update data when changes occur
- Manages loading states while data is being fetched
- Handles errors gracefully with user-friendly messages

### Step 8: Create middleware for route protection

Create a middleware.ts file in the root directory that:
- Protects the dashboard route by checking for valid authentication
- Redirects unauthenticated users to the home page
- Uses the Supabase server client to verify session validity
- Handles edge cases like expired sessions

## Component Development

### Step 9: Create LoginButton component

In components/LoginButton.tsx, create a client component that:
- Renders a styled button with Google branding
- Implements an onClick handler that calls supabase.auth.signInWithOAuth with Google provider
- Configures the OAuth redirect URL to return to the dashboard
- Handles loading states during the sign-in process
- Displays appropriate error messages if sign-in fails
- Uses Tailwind CSS for styling with hover and focus states

### Step 10: Create Header component

In components/Header.tsx, create a component that:
- Displays the application name "The Debt Note" prominently
- Shows the current user's avatar image and full name
- Includes a logout button that calls supabase.auth.signOut
- Uses responsive design that works on mobile and desktop
- Implements proper accessibility attributes
- Handles cases where user avatar or name might be missing

### Step 11: Create BalanceSummary component

In components/BalanceSummary.tsx, create a component that:
- Receives all expenses and expense_splits data as props
- Calculates the total amount the current user is owed by others
- Calculates the total amount the current user owes to others
- Computes and displays the net balance (positive means owed money, negative means owes money)
- Uses color coding (green for positive, red for negative balances)
- Formats currency values properly with Indian Rupee symbol
- Implements the balance calculation logic as described in the backend instructions

### Step 12: Create AddExpenseModal component

In components/AddExpenseModal.tsx, create a modal component that:
- Contains a form with fields for description (text input) and amount (number input)
- Includes a dropdown for split method with options "Split Evenly with Everyone" and "Custom Split"
- Shows checkboxes for selecting roommates when "Split Evenly" is selected
- Shows individual amount inputs for each person when "Custom Split" is selected
- Validates that the split amounts equal the total expense amount
- Fetches the list of all users from the profiles table to populate selection options
- Calls the add_expense database function when the form is submitted
- Handles form submission with loading states and success/error feedback
- Closes the modal after successful submission
- Resets form data when closed

### Step 13: Create ExpenseList component

In components/ExpenseList.tsx, create a component that:
- Receives an array of expenses with their associated splits and user information
- Maps over the expenses array and renders an ExpenseItem for each expense
- Sorts expenses by creation date in descending order (newest first)
- Implements infinite scrolling or pagination if the expense list becomes very long
- Shows a message when no expenses exist yet
- Handles loading states while expense data is being fetched

### Step 14: Create ExpenseItem component

In components/ExpenseItem.tsx, create a component that:
- Displays expense information including description, amount, and who paid
- Shows the date the expense was created in a user-friendly format
- Lists all the people involved in the split and their respective amounts
- Uses different visual styling to distinguish between expenses paid by the current user versus others
- Formats all monetary amounts with proper currency symbols
- Includes subtle animations or hover effects for better user experience
- Shows expense details in an expandable format if there are many splits

### Step 15: Create SettleUp component

In components/SettleUp.tsx, create a component that:
- Calculates the overall debt situation between all users using the balance data
- Determines the minimum number of transactions needed to settle all debts
- Displays clear instructions like "Aditya pays Priya ₹250 to settle all debts"
- Provides buttons to mark settlements as completed
- Calls the settle_debts database function when a settlement is confirmed
- Updates the UI immediately after successful settlement
- Handles cases where no settlements are needed
- Implements confirmation dialogs before recording settlements

## State Management and Data Flow

### Step 16: Implement real-time data updates

In the dashboard page, set up real-time subscriptions that:
- Listen for changes to the expenses table and update the local state
- Listen for changes to the expense_splits table and update related calculations
- Listen for new user profiles being added
- Handle subscription cleanup when components unmount
- Manage state updates to prevent unnecessary re-renders
- Show subtle notifications when data updates occur

### Step 17: Create custom hooks for data operations

Create a hooks directory and implement the following custom hooks:

Create useExpenses hook that:
- Manages the expenses state and provides methods to add new expenses
- Handles loading and error states for expense operations
- Implements optimistic updates for better user experience

Create useProfiles hook that:
- Manages the user profiles state
- Provides methods to fetch and update profile information

Create useBalances hook that:
- Calculates and manages balance information for all users
- Updates automatically when expense data changes
- Provides formatted balance data for display components

### Step 18: Implement error handling and loading states

Throughout the application, implement consistent error handling that:
- Shows user-friendly error messages for network failures
- Provides retry mechanisms for failed operations
- Handles authentication errors by redirecting to login
- Uses skeleton loading components for better perceived performance
- Implements toast notifications for success and error feedback

## Styling and UI Polish

### Step 19: Create responsive design

Ensure all components work properly on mobile devices by:
- Using Tailwind CSS responsive classes throughout
- Testing on various screen sizes from mobile to desktop
- Implementing touch-friendly button sizes and spacing
- Using appropriate font sizes that scale properly
- Making forms easily usable on mobile keyboards

### Step 20: Add loading and empty states

Create reusable loading components that:
- Show skeleton layouts while data is loading
- Display appropriate messages when no data exists
- Use consistent loading indicators across the application
- Handle partial loading states when some data is available

### Step 21: Implement form validation

Add client-side validation to all forms that:
- Validates expense amounts are positive numbers
- Ensures expense descriptions are not empty
- Checks that split amounts add up to the total expense
- Provides real-time validation feedback as users type
- Prevents form submission when validation fails

## Performance Optimization

### Step 22: Optimize data fetching

Implement efficient data fetching by:
- Using React Query or SWR for caching expensive calculations
- Implementing pagination for large expense lists
- Lazy loading components that are not immediately visible
- Debouncing search and filter inputs
- Minimizing unnecessary API calls

### Step 23: Optimize bundle size

Reduce the application bundle size by:
- Using dynamic imports for heavy components like the modal
- Tree-shaking unused Lucide React icons
- Optimizing images and using Next.js Image component
- Analyzing bundle size and removing unused dependencies

## Testing and Quality Assurance

### Step 24: Test user flows

Manually test the following user flows:
- New user registration and profile creation through Google OAuth
- Adding expenses with different split methods
- Viewing balance calculations and settlement recommendations
- Real-time updates when other users add expenses
- Settling debts between users
- Logging out and logging back in

### Step 25: Handle edge cases

Implement proper handling for edge cases including:
- Users with no expenses yet
- Expenses with only one person (personal expenses)
- Very large expense amounts
- Network connectivity issues
- Users deleting their Google accounts
- Simultaneous edits by multiple users

## Deployment Preparation

### Step 26: Configure production environment

Set up the application for production deployment by:
- Configuring environment variables for production Supabase instance
- Setting up proper error logging and monitoring
- Enabling Next.js production optimizations
- Configuring security headers and CORS policies
- Testing the application with production data

### Step 27: Create deployment configuration

Prepare the application for Vercel deployment by:
- Creating a vercel.json configuration file if needed
- Setting up environment variables in Vercel dashboard
- Configuring domain and SSL settings
- Setting up monitoring and analytics
- Creating a deployment checklist for future updates