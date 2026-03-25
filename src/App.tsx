import { HashRouter, Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import { ConfigProvider, Layout, Menu, theme } from 'antd';
import { InboxOutlined, ContainerOutlined, ExperimentOutlined, FolderOpenOutlined } from '@ant-design/icons';
import zhCN from 'antd/locale/zh_CN';
import { AppProvider } from './store/AppProvider';
import ProductsPage from './pages/ProductsPage';
import ContainersPage from './pages/ContainersPage';
import PackingPage from './pages/PackingPage';
import PlansPage from './pages/PlansPage';
import SharePage from './pages/SharePage';

const { Sider, Content } = Layout;

const menuItems = [
  { key: '/products', icon: <InboxOutlined />, label: '产品管理' },
  { key: '/containers', icon: <ContainerOutlined />, label: '容器管理' },
  { key: '/packing', icon: <ExperimentOutlined />, label: '装箱计算' },
  { key: '/plans', icon: <FolderOpenOutlined />, label: '历史方案' },
];

function AppLayout() {
  const navigate = useNavigate();
  const location = useLocation();

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Sider theme="light" width={200} style={{ borderRight: '1px solid #f0f0f0' }}>
        <div style={{ height: 64, display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700, fontSize: 18, color: '#1677ff' }}>
          3D 装箱工具
        </div>
        <Menu
          mode="inline"
          selectedKeys={[location.pathname]}
          items={menuItems}
          onClick={({ key }) => navigate(key)}
        />
      </Sider>
      <Content style={{ padding: 24, background: '#f5f5f5', overflow: 'auto' }}>
        <Routes>
          <Route path="/products" element={<ProductsPage />} />
          <Route path="/containers" element={<ContainersPage />} />
          <Route path="/packing" element={<PackingPage />} />
          <Route path="/plans" element={<PlansPage />} />
          <Route path="/share" element={<SharePage />} />
          <Route path="*" element={<Navigate to="/products" replace />} />
        </Routes>
      </Content>
    </Layout>
  );
}

export default function App() {
  return (
    <ConfigProvider locale={zhCN} theme={{ algorithm: theme.defaultAlgorithm }}>
      <AppProvider>
        <HashRouter>
          <AppLayout />
        </HashRouter>
      </AppProvider>
    </ConfigProvider>
  );
}
