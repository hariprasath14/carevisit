-- Runs once, when the database is first created.
CREATE DATABASE carevisit_test;
\connect carevisit_test
CREATE EXTENSION IF NOT EXISTS postgis;
