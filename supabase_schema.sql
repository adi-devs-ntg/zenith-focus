-- Create profiles table
create table profiles (
  id uuid references auth.users not null primary key,
  name text,
  email text,
  avatar text,
  trust_score int default 75,
  total_focus_seconds bigint default 0,
  streak int default 0,
  last_active_date date,
  updated_at timestamp with time zone default timezone('utc'::text, now())
);

-- Enable Row Level Security (RLS)
alter table profiles enable row level security;

-- Create policies
create policy "Public profiles are viewable by everyone." on profiles for select using ( true );
create policy "Users can insert their own profile." on profiles for insert with check ( auth.uid() = id );
create policy "Users can update own profile." on profiles for update using ( auth.uid() = id );

-- Create tasks table
create table tasks (
  id text not null, -- Keeping text id to match existing logic, or use uuid default gen_random_uuid()
  user_id uuid references auth.users not null,
  title text not null,
  is_repeating boolean default false,
  priority text check (priority in ('low', 'medium', 'high')),
  total_time_spent int default 0,
  completed boolean default false,
  color text,
  created_at timestamp with time zone default timezone('utc'::text, now()),
  primary key (user_id, id) -- Composite key as ID might not be unique globally if we rely on simple strings
);

alter table tasks enable row level security;
create policy "Users can view own tasks." on tasks for select using ( auth.uid() = user_id );
create policy "Users can insert own tasks." on tasks for insert with check ( auth.uid() = user_id );
create policy "Users can update own tasks." on tasks for update using ( auth.uid() = user_id );
create policy "Users can delete own tasks." on tasks for delete using ( auth.uid() = user_id );

-- Create habits table
create table habits (
  id text not null,
  user_id uuid references auth.users not null,
  name text not null,
  goal int default 0,
  color text,
  created_at timestamp with time zone default timezone('utc'::text, now()),
  primary key (user_id, id)
);

alter table habits enable row level security;
create policy "Users can view own habits." on habits for select using ( auth.uid() = user_id );
create policy "Users can insert own habits." on habits for insert with check ( auth.uid() = user_id );
create policy "Users can update own habits." on habits for update using ( auth.uid() = user_id );
create policy "Users can delete own habits." on habits for delete using ( auth.uid() = user_id );

-- Create sessions table
create table sessions (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users not null,
  task_id text,
  timestamp bigint, -- Storing as timestamp in ms
  duration int,
  verdict text,
  integrity_score int,
  tab_violations int,
  created_at timestamp with time zone default timezone('utc'::text, now())
);

alter table sessions enable row level security;
create policy "Users can view own sessions." on sessions for select using ( auth.uid() = user_id );
create policy "Users can insert own sessions." on sessions for insert with check ( auth.uid() = user_id );

-- Trigger to handle new user signup
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.profiles (id, email, name, avatar)
  values (new.id, new.email, new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'avatar_url');
  return new;
end;
$$ language plpgsql security definer;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();
