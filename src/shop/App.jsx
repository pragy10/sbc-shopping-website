import { Routes, Route, useLocation } from 'react-router-dom'
import { useEffect } from 'react'
import { CatalogProvider } from './catalog.jsx'
import Layout from './Layout.jsx'
import Home from './pages/Home.jsx'
import Shop from './pages/Shop.jsx'
import Product from './pages/Product.jsx'
import HowToOrder from './pages/HowToOrder.jsx'
import Policies from './pages/Policies.jsx'
import Reviews from './pages/Reviews.jsx'
import NotFound from './pages/NotFound.jsx'

function ScrollToTop() {
  const { pathname } = useLocation()
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])
  return null
}

export default function App() {
  return (
    <CatalogProvider>
      <ScrollToTop />
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<Home />} />
          <Route path="shop" element={<Shop />} />
          <Route path="shop/:category" element={<Shop />} />
          <Route path="product/:slug" element={<Product />} />
          <Route path="how-to-order" element={<HowToOrder />} />
          <Route path="policies" element={<Policies />} />
          <Route path="reviews" element={<Reviews />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </CatalogProvider>
  )
}
