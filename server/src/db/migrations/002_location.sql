-- Where a therapist practises, and whether they see people in person, online or both.
alter table therapist_profiles
  add column city text check (city is null or length(city) between 2 and 60),
  add column locality text check (locality is null or length(locality) between 2 and 80),
  add column pincode text check (pincode is null or pincode ~ '^[1-9][0-9]{5}$'),
  add column clinic_address text check (clinic_address is null or length(clinic_address) <= 240),
  add column latitude double precision check (latitude is null or latitude between 6 and 37.5),
  add column longitude double precision check (longitude is null or longitude between 68 and 97.5),
  add column session_modes text[] not null default '{online}'
    check (cardinality(session_modes) between 1 and 2 and session_modes <@ array['online', 'in_person']::text[]),
  add constraint therapist_coords_together check ((latitude is null) = (longitude is null)),
  add constraint therapist_in_person_has_address check (
    not ('in_person' = any(session_modes)) or (clinic_address is not null and latitude is not null));

create index therapist_profiles_city_idx on therapist_profiles (lower(city));

-- How a booked session takes place. In-person sessions happen at the therapist's clinic address.
alter table bookings
  add column session_mode text not null default 'online' check (session_mode in ('online', 'in_person'));
