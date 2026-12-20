import { Suspense } from 'react'
import { Routes, Route } from 'react-router-dom'
import { ThemeProvider } from './contexts/ThemeContext'
import Layout from './components/Layout'
import PageTurnRouter from './components/PageTurnRouter'
import ErrorBoundary from './components/ErrorBoundary'
import { appRoutes } from './config/routes'

function App() {
  return (
    <ThemeProvider>
      <PageTurnRouter>
        <Layout>
          <ErrorBoundary>
            <Suspense fallback={<p role="status" className="text-content-muted">loading</p>}>
              <Routes>
                {appRoutes.map(({ path, Component }) => (
                  <Route key={path} path={path} element={<Component />} />
                ))}
              </Routes>
            </Suspense>
          </ErrorBoundary>
        </Layout>
      </PageTurnRouter>
    </ThemeProvider>
  )
}

export default App
