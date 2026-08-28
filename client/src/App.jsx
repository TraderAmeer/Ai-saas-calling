import React from 'react';
import AppProvider from './app/providers/AppProvider';
import AppRouter from './app/router/AppRouter';

export const App = () => {
  return (
    <AppProvider>
      <AppRouter />
    </AppProvider>
  );
};

export default App;
