import { createSlice } from '@reduxjs/toolkit';

const initialState = {
  user: null,
  organization: null,
  accessToken: null,
  isAuthenticated: false,
  isInitialized: false, // Prevents route redirection flicker while checking silent session
};

export const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    setCredentials: (state, action) => {
      const { user, organization, accessToken } = action.payload;
      state.user = user;
      state.organization = organization;
      if (accessToken !== undefined) {
        state.accessToken = accessToken;
      }
      state.isAuthenticated = true;
      state.isInitialized = true;
    },
    setAccessToken: (state, action) => {
      state.accessToken = action.payload;
      state.isAuthenticated = true;
    },
    updateUser: (state, action) => {
      state.user = { ...state.user, ...action.payload };
    },
    updateOrganization: (state, action) => {
      state.organization = { ...state.organization, ...action.payload };
    },
    setInitialized: (state, action) => {
      state.isInitialized = action.payload !== undefined ? action.payload : true;
    },
    clearCredentials: (state) => {
      state.user = null;
      state.organization = null;
      state.accessToken = null;
      state.isAuthenticated = false;
      state.isInitialized = true;
    },
  },
});

export const {
  setCredentials,
  setAccessToken,
  updateUser,
  updateOrganization,
  setInitialized,
  clearCredentials,
} = authSlice.actions;

export const selectCurrentUser = (state) => state.auth.user;
export const selectCurrentOrganization = (state) => state.auth.organization;
export const selectAccessToken = (state) => state.auth.accessToken;
export const selectIsAuthenticated = (state) => state.auth.isAuthenticated;
export const selectIsInitialized = (state) => state.auth.isInitialized;

export default authSlice.reducer;
