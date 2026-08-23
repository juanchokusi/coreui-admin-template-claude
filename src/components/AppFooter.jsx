import React from 'react'
import { CFooter } from '@coreui/react'

const AppFooter = () => {
  return (
    <CFooter className="px-4">
      <div>
        <a href="https://greendataweb.com" target="_blank" rel="noopener noreferrer">
          GreenDataWeb
        </a>
        <span className="ms-1">&copy; 2026 Derechos reservados.</span>
      </div>
      <div className="ms-auto">
        <span className="me-1">Powered by</span>
        <a href="https://greendataweb.com" target="_blank" rel="noopener noreferrer">
          Greendataweb-Cusco-Peru
        </a>
      </div>
    </CFooter>
  )
}

export default React.memo(AppFooter)
