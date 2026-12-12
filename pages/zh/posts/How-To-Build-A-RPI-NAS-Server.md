---
lang: zh
title: 树莓派NAS搭建
slug: How-To-Build-A-RPI-NAS-Server
type: post
date: February 3, 2022
summary: 树莓派NAS搭建（踩坑）记录
tags:
  - ArozOS
  - DIY
  - Raspberry Pi
---

<img src="/article-assets/How-To-Build-A-RPI-NAS-Server/72FCD024-BF9C-4FFB-897A-A6C38B4DDCAD.jpeg" alt="树莓派NAS搭建配图（图1）" title="树莓派NAS搭建配图" loading="eager" decoding="async">

# 源起（踩坑）

自从了解了NAS这一大坑后，我便深陷其中，无法挣脱。奈何市面上的商用NAS都价格昂贵且封闭，这些都是阻碍我购买的原因。且这时初生牛犊不怕虎，觉得自己可以用手中剩余的树莓派DIY一个。

# 事前准备（入坑）

## 硬件

1. 树莓派4B（本人用的是4G）
2. 5.5\*2.1 DC—005插座（一个）
3. 排母（1x2p一个）
4. 电木板（5\*/cm 一块)
5. XL6009 DC-DC自动升降压（一块）
6. 绿联sata转usb3.0（一个）
7. 26AWG线一捆
8. 焊接装备一套
9. TF卡（本人SanDisk 64G一张）

## 3D建模

说起这个，其实我是不太擅长（可以说不会的）。但是在[Tobychui](https://github.com/tobychui)的帮助下，我借用了他的[模版](https://www.thingiverse.com/thing:4864913)用优秀的[aprint](https://aprint.io)成功建模。

[61fbef58d45ea](http://tmp.link/f/61fbef58d45ea)

<img src="/article-assets/How-To-Build-A-RPI-NAS-Server/6FD93060-01C2-4B66-AEE3-7211A350CF06.jpeg" alt="树莓派NAS搭建中“3D建模”部分的配图（图2）" title="3D建模部分配图" loading="lazy" decoding="async">

<img src="/article-assets/How-To-Build-A-RPI-NAS-Server/FA279133-7145-48B2-A70B-6BF27E47764A.jpeg" alt="树莓派NAS搭建中“3D建模”部分的配图（图3）" title="3D建模部分配图" loading="lazy" decoding="async">

<img src="/article-assets/How-To-Build-A-RPI-NAS-Server/85AD81ED-1A37-4C77-AA9D-CA57C9EFC23F.jpeg" alt="树莓派NAS搭建中“3D建模”部分的配图（图4）" title="3D建模部分配图" loading="lazy" decoding="async">

<img src="/article-assets/How-To-Build-A-RPI-NAS-Server/IMG_A2B2053FA2E5-1.jpeg" alt="树莓派NAS搭建中“3D建模”部分的配图（图5）" title="3D建模部分配图" loading="lazy" decoding="async">

# 动手DIY（直接见坑）

## 焊接部分

<img src="/article-assets/How-To-Build-A-RPI-NAS-Server/32582800-9D23-4E02-87DF-860C5EE93971.jpeg" alt="树莓派NAS搭建中“焊接部分”部分的配图（图6）" title="焊接部分部分配图" loading="lazy" decoding="async">

<img src="/article-assets/How-To-Build-A-RPI-NAS-Server/73D87562-C4FE-4F4B-9138-2BD13F04925C.jpeg" alt="树莓派NAS搭建中“焊接部分”部分的配图（图7）" title="焊接部分部分配图" loading="lazy" decoding="async">

## 软件部分

这里采用的当然是[ArozOS](https://github.com/tobychui/arozos)啦，而运行在其下的是[DietPi](https://dietpi.com/)。同时采用了[Tailscale](https://tailscale.com/)与[OmniEdge](https://omniedge.io/)进行远程连接。

安装方式可看[上一篇文章](https://blog.pi-dal.com/%E9%80%82%E7%94%A8%E4%BA%8E%E6%A0%91%E8%8E%93%E6%B4%BE%E7%9A%84%E9%80%9A%E7%94%A8Web%E6%A1%8C%E9%9D%A2%E6%93%8D%E4%BD%9C%E7%B3%BB%E7%BB%9F)。

<img src="/article-assets/How-To-Build-A-RPI-NAS-Server/8B82DA13-160D-4C47-92BD-94967F143B65.jpeg" alt="树莓派NAS搭建中“软件部分”部分的配图（图8）" title="软件部分部分配图" loading="lazy" decoding="async">

## 成果展示

<img src="/article-assets/How-To-Build-A-RPI-NAS-Server/IMG_3292.heic" alt="树莓派NAS搭建中“成果展示”部分的配图（图9）" title="成果展示部分配图" loading="lazy" decoding="async">

<img src="/article-assets/How-To-Build-A-RPI-NAS-Server/IMG_3294.heic" alt="树莓派NAS搭建中“成果展示”部分的配图（图10）" title="成果展示部分配图" loading="lazy" decoding="async">

<img src="/article-assets/How-To-Build-A-RPI-NAS-Server/IMG_3295.heic" alt="树莓派NAS搭建中“成果展示”部分的配图（图11）" title="成果展示部分配图" loading="lazy" decoding="async">

[https://player.bilibili.com/player.html?aid=296266066&bvid=BV1sF411J7FD&cid=500715652](https://player.bilibili.com/player.html?aid=296266066&bvid=BV1sF411J7FD&cid=500715652)

<img src="/article-assets/How-To-Build-A-RPI-NAS-Server/E9DC7B19-42F3-4D05-822F-3C9E13249E46.jpeg" alt="树莓派NAS搭建中“成果展示”部分的配图（图12）" title="成果展示部分配图" loading="lazy" decoding="async">

<img src="/article-assets/How-To-Build-A-RPI-NAS-Server/D62A6E7B-0B09-4BE2-9616-3177E12F78F4.jpeg" alt="树莓派NAS搭建中“成果展示”部分的配图（图13）" title="成果展示部分配图" loading="lazy" decoding="async">

<img src="/article-assets/How-To-Build-A-RPI-NAS-Server/43FA4084-61A0-4546-949F-D5B9FE194568.jpeg" alt="树莓派NAS搭建中“成果展示”部分的配图（图14）" title="成果展示部分配图" loading="lazy" decoding="async">

<img src="/article-assets/How-To-Build-A-RPI-NAS-Server/1DA9B3F0-C889-481C-B0FE-DA55A3B59944.jpeg" alt="树莓派NAS搭建中“成果展示”部分的配图（图15）" title="成果展示部分配图" loading="lazy" decoding="async">

# 番外

## 改进

我在原先[Tobychui](https://github.com/tobychui)的方案下还有所改进

1. 整合了旧有的树莓派外壳，使其拥有了风扇
2. 开了HDMI一侧的孔（方便以后开发
3. 将USB口上方的一部分去掉，可以方便引接口

## 大坑

因为我在先前的DIY经验不足，所以这次有很多意料之外的大坑。

1. 26awgs比30awgs粗
2. 转接板断货（所以后来换了绿联）
3. 绿联转接板拆完后由于高温焊接直接焊盘脱落
4. ...

# 结尾/致谢

这次的DIY是我了解了许多有关电路的知识，也拥有了自己的一台NAS。这里也谢谢[Tobychui](https://github.com/tobychui)的帮助！😄😄😄

也欢迎大家来参与帮忙维护[ArozOS](https://github.com/tobychui/arozos) 。

也欢迎加入我们的[telegram群组](https://t.me/ArOZBeta)。
