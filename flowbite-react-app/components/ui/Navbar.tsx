"use client";

import { Avatar, DarkThemeToggle, Navbar, NavbarBrand } from "flowbite-react";

interface AppNavbarProps {
  onMenuClick?: () => void;
}

export function AppNavbar({ onMenuClick }: AppNavbarProps) {
  return (
    <Navbar fluid className="border-b border-gray-200 dark:border-gray-700">
      <div className="flex items-center gap-3 mr-3">
        <button
          type="button"
          onClick={onMenuClick}
          className="cursor-pointer rounded-lg p-2 text-gray-500 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-700 lg:hidden"
        >
          <svg
            className="h-6 w-6"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M4 6h16M4 12h16M4 18h16"
            />
          </svg>
        </button>
      </div>
      <NavbarBrand href="#">
        <span className="self-center whitespace-nowrap text-xl font-semibold text-gray-900 dark:text-white">
          IT GRC
        </span>
      </NavbarBrand>
      <div className="flex items-center gap-3 ml-auto">
        <DarkThemeToggle />
        {/* <button
          type="button"
          aria-label="Notifications"
          className="relative rounded-lg p-2 text-gray-500 hover:bg-gray-100 dark:text-gray-400 dark:hover:bg-gray-700"
        >
          <svg
            className="h-5 w-5"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
            />
          </svg>
        </button> */}
        {/* <Avatar
          alt="User avatar"
          img="https://flowbite.com/docs/images/people/profile-picture-5.jpg"
          rounded
        /> */}
      </div>
    </Navbar>
  );
}
