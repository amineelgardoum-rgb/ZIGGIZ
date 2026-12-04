-- Baseline schema for fresh databases.
--
-- Production already has these tables; Flyway baselines it at version 1 and
-- skips this file. New databases run it once, then later migrations apply.
-- Generated from the JPA entity model, so keep it in sync when entities change.

create table bookings (date date not null, people int not null, session_time time, total_price_mad numeric(10,2), unit_price_mad numeric(10,2), created_at datetime2(7) not null, id bigint identity not null, option_id bigint not null, user_id bigint not null, payment_method varchar(16) check ((payment_method in ('CARD','CASH'))), payment_access_hash varchar(64), customer_name varchar(255), message varchar(255), status varchar(255) not null check ((status in ('PENDING','CONFIRMED','CANCELLED'))), primary key (id));
create table payments (amount_mad numeric(10,2) not null, booking_id bigint not null, created_at datetime2(7) not null, id bigint identity not null, updated_at datetime2(7) not null, currency varchar(255) not null, failure_reason varchar(255), provider varchar(255) not null, provider_token_id varchar(255), provider_transaction_id varchar(255), status varchar(255) not null check ((status in ('PENDING','PAID','FAILED','REFUNDED'))), primary key (id));
create table reviews (displayed bit not null, rating int not null, id bigint identity not null, user_id bigint not null, author_name varchar(255), author_role varchar(255), quote TEXT not null, primary key (id));
create table service_options (price_mad numeric(10,2), id bigint identity not null, service_id bigint not null, departure_times varchar(255), name varchar(255) not null, note varchar(255), primary key (id));
create table services (requires_time bit not null, id bigint identity not null, description varchar(255), image varchar(255), name varchar(255) not null, primary key (id));
create table users (id bigint identity not null, email varchar(255) not null, full_name varchar(255) not null, password varchar(255) not null, role varchar(255) not null check ((role in ('ADMIN','CLIENT'))), primary key (id));
create index ix_booking_slot on bookings (option_id, date, session_time, status);
create index ix_booking_status_id on bookings (status, id);
create index ix_payment_transaction on payments (provider_transaction_id);
alter table payments add constraint uk_payments_booking unique (booking_id);
create index ix_review_displayed_id on reviews (displayed, id);
alter table service_options add constraint uk_service_options_service_name unique (service_id, name);
alter table services add constraint UKh4rqgjwnqidx6mvj4i22dxwxe unique (name);
alter table users add constraint UK6dotkott2kjsp8vw4d0m25fb7 unique (email);
alter table bookings add constraint FKfqvr0yka7huak70en7m2roeg1 foreign key (option_id) references service_options;
alter table bookings add constraint FKeyog2oic85xg7hsu2je2lx3s6 foreign key (user_id) references users;
alter table payments add constraint FKc52o2b1jkxttngufqp3t7jr3h foreign key (booking_id) references bookings on delete cascade;
alter table reviews add constraint FKcgy7qjc1r99dp117y9en6lxye foreign key (user_id) references users;
alter table service_options add constraint FK6lpld6mqfcsj1skdjfhuupfih foreign key (service_id) references services;
