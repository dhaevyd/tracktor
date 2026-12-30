/**
 * The phone has no accounts. Server-only routes still name these when the static build compiles
 * its throwaway server bundle; the seeder's demo path is never taken.
 */
const unavailable = async (..._args: unknown[]): Promise<never> => {
  throw new Error('Accounts are not available on the phone');
};
export const createUser = unavailable;
export const createOrUpdateUser = unavailable;
export const loginUser = unavailable;
export const logoutUser = unavailable;
export const validateSession = unavailable;
export const getUsersCount = unavailable;
export const updateUserProfile = unavailable;
