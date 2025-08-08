import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';
import Login from '../Login';

describe('Login Component', () => {
  it('renders the login form', () => {
    render(<Login onLogin={() => {}} />);

    expect(screen.getByRole('heading', { name: /enter your username/i })).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/username/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /join chat/i })).toBeInTheDocument();
  });

  it('allows the user to enter a username', () => {
    render(<Login onLogin={() => {}} />);
    const input = screen.getByPlaceholderText(/username/i);
    fireEvent.change(input, { target: { value: 'TestUser' } });
    expect(input.value).toBe('TestUser');
  });

  it('calls onLogin with the username when the form is submitted', () => {
    const handleLogin = jest.fn();
    render(<Login onLogin={handleLogin} />);

    const input = screen.getByPlaceholderText(/username/i);
    const button = screen.getByRole('button', { name: /join chat/i });

    fireEvent.change(input, { target: { value: 'TestUser' } });
    fireEvent.click(button);

    expect(handleLogin).toHaveBeenCalledTimes(1);
    expect(handleLogin).toHaveBeenCalledWith('TestUser');
  });

  it('does not call onLogin if the username is empty', () => {
    const handleLogin = jest.fn();
    render(<Login onLogin={handleLogin} />);

    const button = screen.getByRole('button', { name: /join chat/i });
    fireEvent.click(button);

    expect(handleLogin).not.toHaveBeenCalled();
  });
});
