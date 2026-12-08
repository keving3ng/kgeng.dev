import { Suspense } from 'react'
import { BrowserRouter as Router, Routes, Route } from 'react-router-dom'
import { ThemeProvider } from './contexts/ThemeContext'
import Layout from './components/Layout'
import ErrorBoundary from './components/ErrorBoundary'
import { appRoutes } from './config/routes'

function App() {
  return (
    <ThemeProvider>
      <Router>
        <ErrorBoundary>
          <Layout>
            <Suspense fallback={null}>
            <Routes>
              {appRoutes.map(({ path, Component }) => (
                <Route key={path} path={path} element={<Component />} />
              ))}
            </Routes>
            </Suspense>
          </Layout>
        </ErrorBoundary>
      </Router>
    </ThemeProvider>
  )
}

export default App
